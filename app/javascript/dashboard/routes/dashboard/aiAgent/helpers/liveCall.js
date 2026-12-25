import { CALL_RATE, fromBase64, resampler, toBase64 } from './pcm';

// A test call from the browser over Cartesia's WebSocket. It sends the microphone, plays the agent and
// reports each turn. The messages follow https://docs.cartesia.ai/api-reference/agents/agent-websocket.

const VERSION = '2026-08-14';
// A little room before the first sound, so a late piece doesn't leave a gap.
const LEAD_SECONDS = 0.08;
const NORMAL_CLOSE = 1000;
// Collects the microphone in pieces of about 40 ms, off the page's own thread.
const MIC = `registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(Math.round(sampleRate * 0.04)); this.n = 0; }
  process([input]) {
    for (const s of input[0] ?? []) { this.buf[this.n++] = s; if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice()); this.n = 0; } }
    return true;
  }
});`;

// Why a call didn't work, as a key of AI_AGENT.VOICE.TEST.ERRORS.
export const CALL_PROBLEMS = {
  noMic: 'NO_MIC',
  blocked: 'MIC_BLOCKED',
  micStopped: 'MIC_STOPPED',
  noConnection: 'NO_CONNECTION',
  ended: 'ENDED_EARLY',
};

// Asks for the microphone first, so a "no" there never starts a call. Throws an error whose message is a problem.
export async function openMic() {
  const audio = new AudioContext();
  try {
    const mic = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    return { audio, mic };
  } catch (error) {
    audio.close();
    throw new Error(
      error?.name === 'NotFoundError'
        ? CALL_PROBLEMS.noMic
        : CALL_PROBLEMS.blocked
    );
  }
}

export function closeMic({ audio, mic }) {
  mic.getTracks().forEach(track => track.stop());
  if (audio.state !== 'closed') audio.close();
}

// Calls back with onReady(), onTurn({ id, who, text, done }), onAgentTalking(isTalking), and once with
// onEnd(problem), where the problem is empty after a normal goodbye.
export function startCall({ url, token }, io, on) {
  const address = new URL(url);
  address.searchParams.set('cartesia_version', VERSION);
  address.searchParams.set('access_token', token);
  const socket = new WebSocket(address);
  const { audio, mic } = io;
  const playing = new Set();
  const texts = new Map();
  let next = 0;
  let isOver = false;
  let isReady = false;
  let problem = '';

  const send = event => {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(event));
    }
  };

  const finish = () => {
    if (isOver) return;
    isOver = true;
    mic.getTracks().forEach(track => track.stop());
    // Let the goodbye play out. Closing the sound right away would cut it off.
    const left = Math.max(0, next - audio.currentTime);
    setTimeout(() => {
      closeMic(io);
      on.onAgentTalking(false);
    }, left * 1000);
    on.onEnd(problem);
  };

  // The caller spoke over the agent, so what's still waiting to play is dropped.
  const hush = () => {
    playing.forEach(source => source.stop());
    playing.clear();
    next = 0;
    on.onAgentTalking(false);
  };

  const play = samples => {
    if (!samples.length || audio.state === 'closed') return;
    const buffer = audio.createBuffer(1, samples.length, CALL_RATE);
    buffer.copyToChannel(samples, 0);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    if (next < audio.currentTime) next = audio.currentTime + LEAD_SECONDS;
    source.start(next);
    next += buffer.duration;
    if (!playing.size) on.onAgentTalking(true);
    playing.add(source);
    source.onended = () => {
      if (playing.delete(source) && !playing.size) on.onAgentTalking(false);
    };
  };

  const listen = async () => {
    const code = URL.createObjectURL(
      new Blob([MIC], { type: 'text/javascript' })
    );
    try {
      await audio.audioWorklet.addModule(code);
    } finally {
      URL.revokeObjectURL(code);
    }
    if (isOver) return;
    const node = new AudioWorkletNode(audio, 'mic', { numberOfOutputs: 0 });
    const fit = resampler(audio.sampleRate);
    node.port.onmessage = ({ data }) => {
      if (!isOver) send({ type: 'audio_input', audio: toBase64(fit(data)) });
    };
    audio.createMediaStreamSource(mic).connect(node);
  };

  const failWith = reason => {
    problem = reason;
    socket.close(NORMAL_CLOSE);
    finish();
  };

  const HANDLERS = {
    session_ready: () => {
      isReady = true;
      on.onReady();
      listen().catch(() => failWith(CALL_PROBLEMS.micStopped));
    },
    audio_output: event => play(fromBase64(event.audio)),
    audio_output_clear: hush,
    turn_output_text_delta: event => {
      const text = (texts.get(event.turn) ?? '') + (event.text ?? '');
      texts.set(event.turn, text);
      on.onTurn({ id: event.turn, who: 'agent', text, done: false });
    },
    turn_ended: event => {
      const text = event.text?.trim();
      if (!text) return;
      on.onTurn({
        id: event.turn,
        who: event.role === 'user' ? 'caller' : 'agent',
        text,
        done: true,
      });
    },
    error: event => {
      if (event.fatal) problem = CALL_PROBLEMS.ended;
    },
  };

  socket.onopen = () =>
    send({
      type: 'session_create',
      audio: { input_format: `pcm_${CALL_RATE}`, continuous_input: true },
    });
  socket.onmessage = ({ data }) => {
    const event = JSON.parse(data);
    HANDLERS[event.type]?.(event);
  };
  socket.onclose = () => {
    if (!isReady && !problem) problem = CALL_PROBLEMS.noConnection;
    finish();
  };

  return {
    stop: () => {
      hush();
      isReady = true;
      socket.close(NORMAL_CLOSE);
      finish();
    },
  };
}
