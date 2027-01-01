"""Starts the brain: the Magpie engine (or Parlant, with ENGINE=parlant) behind a small web API.

Routes (all need "Authorization: Bearer <BRAIN_API_KEY>" except health):
- GET  /healthz                       {"status": "healthy", "engine": ...}, for Docker and the trial
- PUT  /magpie/knowledge/{team_id}    replace a team's knowledge (help center, website pages and files)
- POST /magpie/reply                  one reply (the Magpie engine, or Parlant when ENGINE=parlant): the conversation
                                      so far in; the reply, its sources, the fact check,
                                      the attack check, tools, proposals, handoff and handoff note out, with the
                                      engine that answered ("magpie" or "parlant")
- POST /magpie/grade                  replay tests: Magpie's reply now against the one a teammate sent
- POST /magpie/detect                tags a conversation with the team's attributes (one small call)
- POST /magpie/quiet                 whether a chat whose customer went quiet is solved (one small call)
- POST /magpie/memories              what to remember about a customer after their chat (one small call)
- POST /magpie/sort                  a chat's labels, priority, and yes or no to the team's questions (one small call)
- POST /magpie/translate             chat messages in another language (one small call each)
- POST /magpie/learn                 joins missed questions that mean the same, for the team's list (one small call)
- POST /magpie/write                 the reply box helpers: rewrite, summarize, suggest a reply, or change the last result
- POST /magpie/staff/step            Ask Magpie: one model call of an answer for a teammate
- POST /magpie/ask                   Ask AI: a person's words (and maybe a turn) in; proposed changes to their setup out
- POST /magpie/build                Build my agent: knowledge and past conversations in; a first setup as proposed changes out
- POST /magpie/answers              Answers: what customers ask most, and what the team's content says to each question
- POST /magpie/draft                 Draft with AI: knowledge and past conversations in; proposed new items for one page out
"""

import hmac
import os
from pathlib import Path

import anthropic
import uvicorn
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from .answers import AnswersRequest, run_answers
from .ask import AskRequest, DraftRequest, run_ask, run_draft
from .builder import BuildRequest, run_build
from .config import load_config
from .detect import DetectRequest, detect_attributes
from .engine import GradeRequest, ReplyRequest, grade_reply, run_reply
from .knowledge import Article, KnowledgeStore, flashrank_reranker, voyage_embedder
from .learn import LearnRequest, learn_questions
from .memories import MemoriesRequest, pick_memories
from .look import LookRequest, look_at
from .quiet import QuietRequest, decide_quiet
from .safety import presidio_mask
from .sort import SortRequest, sort_chat
from .staff import StaffRequest, staff_step
from .stripe import FixtureStripe, GatewayStripe
from .translate import TranslateRequest, translate
from .writing import WriteRequest, write_text

FIXTURE_PATH = Path(__file__).resolve().parent.parent / "trial" / "stripe_fixture.json"


class KnowledgeBody(BaseModel):
    articles: list[Article] = Field(default_factory=list)


def create_app() -> FastAPI:
    config = load_config()
    knowledge = KnowledgeStore(
        config.data_dir / "knowledge",
        voyage_embedder(os.environ["VOYAGE_API_KEY"]),
        flashrank_reranker(config.rerank_model, config.rerank_cache),
    )
    # A team's own Stripe comes with each request; this is only for teams that haven't connected one.
    stripe = {
        "none": None,
        "fixture": FixtureStripe(FIXTURE_PATH),
        "gateway": GatewayStripe(config.gateway_url or "", config.gateway_token or ""),
    }[config.stripe_mode]
    claude = anthropic.AsyncAnthropic()
    mask = presidio_mask() if config.mask_personal_data else None

    parlant = None
    if config.engine == "parlant":
        # Imported here: importing Parlant takes about two seconds and creates $DATA_DIR/parlant, which the default
        # engine doesn't need.
        from .parlant_engine import ParlantEngine

        parlant = ParlantEngine.for_config(config)
    api = FastAPI(title="Magpie brain", lifespan=parlant.running if parlant else None)

    def require_key(authorization: str = Header(default="")) -> None:
        if not hmac.compare_digest(authorization, f"Bearer {config.api_key}"):
            raise HTTPException(status_code=401, detail="unauthorized")

    @api.get("/healthz")
    async def healthz() -> dict[str, str]:
        return {"status": "healthy", "engine": config.engine}

    @api.put("/magpie/knowledge/{team_id}", dependencies=[Depends(require_key)])
    async def put_knowledge(team_id: str, body: KnowledgeBody) -> dict[str, int]:
        pieces = await knowledge.replace(team_id, body.articles)
        return {"articles": len(body.articles), "pieces": pieces}

    @api.post("/magpie/reply", dependencies=[Depends(require_key)])
    async def post_reply(body: ReplyRequest) -> dict:
        if parlant:
            return await parlant.reply(body, knowledge, stripe, claude, config.review_model, mask)
        return await run_reply(body, knowledge, stripe, claude, config.reply_model, config.review_model, mask)

    @api.post("/magpie/grade", dependencies=[Depends(require_key)])
    async def post_grade(body: GradeRequest) -> dict:
        return await grade_reply(body, claude, config.review_model, mask)

    @api.post("/magpie/detect", dependencies=[Depends(require_key)])
    async def post_detect(body: DetectRequest) -> dict:
        return await detect_attributes(body, claude, config.review_model, mask)

    @api.post("/magpie/quiet", dependencies=[Depends(require_key)])
    async def post_quiet(body: QuietRequest) -> dict:
        return await decide_quiet(body, claude, config.review_model, mask)

    @api.post("/magpie/look", dependencies=[Depends(require_key)])
    async def post_look(body: LookRequest) -> dict:
        return await look_at(body, claude, config.reply_model, mask)

    @api.post("/magpie/learn", dependencies=[Depends(require_key)])
    async def post_learn(body: LearnRequest) -> dict:
        return await learn_questions(body, claude, config.review_model, mask)

    @api.post("/magpie/memories", dependencies=[Depends(require_key)])
    async def post_memories(body: MemoriesRequest) -> dict:
        return await pick_memories(body, claude, config.review_model, mask)

    @api.post("/magpie/sort", dependencies=[Depends(require_key)])
    async def post_sort(body: SortRequest) -> dict:
        return await sort_chat(body, claude, config.review_model, mask)

    @api.post("/magpie/translate", dependencies=[Depends(require_key)])
    async def post_translate(body: TranslateRequest) -> dict:
        return await translate(body, claude, config.review_model, mask)

    @api.post("/magpie/write", dependencies=[Depends(require_key)])
    async def post_write(body: WriteRequest) -> dict:
        return await write_text(body, knowledge, claude, config.reply_model, config.review_model, mask)

    @api.post("/magpie/staff/step", dependencies=[Depends(require_key)])
    async def post_staff_step(body: StaffRequest) -> dict:
        return await staff_step(body, knowledge, claude, config.reply_model, mask)

    @api.post("/magpie/ask", dependencies=[Depends(require_key)])
    async def post_ask(body: AskRequest) -> dict:
        try:
            return await run_ask(body, knowledge, claude, config.ask_model, mask)
        except Exception as error:
            print(f"[brain] ask failed: {type(error).__name__}", flush=True)
            raise HTTPException(status_code=502, detail="drafting failed") from error

    @api.post("/magpie/draft", dependencies=[Depends(require_key)])
    async def post_draft(body: DraftRequest) -> dict:
        try:
            return await run_draft(body, knowledge, claude, config.ask_model, mask)
        except Exception as error:
            print(f"[brain] draft failed: {type(error).__name__}", flush=True)
            raise HTTPException(status_code=502, detail="drafting failed") from error

    @api.post("/magpie/build", dependencies=[Depends(require_key)])
    async def post_build(body: BuildRequest) -> dict:
        try:
            return await run_build(body, knowledge, claude, config.builder_model, mask)
        except HTTPException:
            raise
        except Exception as error:
            print(f"[brain] build failed: {type(error).__name__}", flush=True)
            raise HTTPException(status_code=502, detail="drafting failed") from error

    @api.post("/magpie/answers", dependencies=[Depends(require_key)])
    async def post_answers(body: AnswersRequest) -> dict:
        try:
            return await run_answers(body, knowledge, claude, config.builder_model, mask)
        except HTTPException:
            raise
        except Exception as error:
            print(f"[brain] answers failed: {type(error).__name__}", flush=True)
            raise HTTPException(status_code=502, detail="answers failed") from error

    print(
        f"[brain] ready on port {config.port}, engine {config.engine}, "
        f"Stripe for unconnected teams: {config.stripe_mode}, masking {'on' if mask else 'off'}",
        flush=True,
    )
    return api


if __name__ == "__main__":
    uvicorn.run(create_app(), host="0.0.0.0", port=load_config().port, log_level="warning")
