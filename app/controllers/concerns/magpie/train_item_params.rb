# What the dashboard may send for each Train section, and for one item of a section when a person edits an AI draft.
module Magpie::TrainItemParams
  STEP = [:id, :kind, :text, :tool, :team].freeze
  PERMITTED = {
    'basics' => [:name, :tone, :length],
    'guidance' => [{ items: [:id, :category, :title, :text, :enabled, :when, :weight, :priority, :raise_effort, :review_tools, { labels: [] },
                             { links: [:kind, :target] }, { observation_ids: [] }, { saved_reply_ids: [] }] }],
    'customer_data' => [{ enabled: [] }],
    'attributes' => [{ items: [:key, :name, :description, :purpose, :enabled, { values: [:name, :description] }] }],
    'escalation' => [{ rules: [:id, :name, :enabled, { conditions: [:field, :op, :value] }, { action: [:kind, :team_id, :priority] }] },
                     { guidance: [:id, :text, :enabled] }],
    'procedures' => [{ items: [:id, :title, :when, :enabled, { inbox_ids: [] }, :inbox_ids,
                               { steps: [*STEP, { then: STEP, otherwise: STEP }] }] }],
    'observations' => [{ items: [:id, :title, :condition, :enabled] }],
    'saved_replies' => [{ items: [:id, :text, :enabled, { observation_ids: [] }] }],
    'glossary' => [{ items: [:id, :term, :meaning, :enabled, { synonyms: [] }] }],
    'agent' => [:persona, :company_summary, :effort, :max_steps, :moderation, :message_review, :tool_review],
    'tools' => [{ consequential: [] }]
  }.freeze

  # One item of each section AI can draft. AI writes only an agent's persona and summary, and only an escalation's
  # guidance lines. Procedures have no entry: a drafted procedure is kept as it is.
  ITEM_PERMITTED = {
    'basics' => PERMITTED['basics'],
    'agent' => [:persona, :company_summary],
    'guidance' => PERMITTED['guidance'].first[:items],
    'observations' => PERMITTED['observations'].first[:items],
    'saved_replies' => PERMITTED['saved_replies'].first[:items],
    'glossary' => PERMITTED['glossary'].first[:items],
    'escalation' => PERMITTED['escalation'].second[:guidance],
    'tests' => [:question, :expected]
  }.freeze

  AI_SECTIONS = [*ITEM_PERMITTED.keys, 'procedures'].freeze
end
