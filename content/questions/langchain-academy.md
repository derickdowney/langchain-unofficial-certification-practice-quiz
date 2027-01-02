# Building and Deploying Managed Agents

## Building the Agent

### Managed Agents Overview

Q: A Managed Agents project can hold many files, but only one of them is required. Which one?
A: `agent.py`
W: `instructions.md`
W: `identity.py`
W: `README.md`
E: `agent.py` defines the agent itself, so without it there is nothing to run. The other files only add to it: `instructions.md` says how it should behave, and `identity.py` who may use it.
id: managed-agents-only-required-file
section: build
tags: project-structure
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)

Q: You give a plain LLM, with no harness around it, the job of researching a topic across dozens of sources. Which of these explain why it struggles?
A: It can't take actions, such as opening a source
A: It has no plan to work through step by step
A: It has nowhere to keep track of its work
W: It can't reason about text that wasn't in its training data
W: It can't answer until it has been fine-tuned on the topic
E: An LLM alone, the bare AI model, can only write answers. Tools, plans, and notes come from the *harness*, the software around it. The model can still reason about any text you give it, without extra training.
id: plain-llm-long-research-task
type: multiple_select
section: build
tags: context-engineering, harness
source: [LangChain: runtimes, frameworks, and harnesses](https://docs.langchain.com/oss/python/concepts/products)
source: [LangChain: agents](https://docs.langchain.com/oss/python/langchain/agents)

Q: You change your agent's `model` from `anthropic:claude-sonnet-4-6` to `openai:gpt-5.5`. What else does the agent need before it can run?
A: An OpenAI API key in `.env`
W: An `openai` server in `tools/mcp.py`
W: A new `name`, because its graph changed
W: A `provider` argument in `agent.py`
E: The part before the colon names the provider, the company that runs the model. It only answers requests with your API key, a kind of password, which belongs in `.env`. `tools/mcp.py` connects tools, not models.
id: model-switch-needs-provider-key
section: build
tags: agent-definition
source: [Managed Agents: define an agent](https://docs.langchain.com/langsmith/python/managed-agents-agent-definition)
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)

Q: What does `mda init my-agent` do?
A: Creates a starter project in a new `my-agent` folder
W: Turns the files in your `my-agent` folder into a project
W: Creates an empty `my-agent` deployment on LangSmith
W: Installs the `mda` CLI in a `my-agent` environment
E: `mda` is the command-line tool for Managed Agents, and `init` writes the first files of a new project. It stops if the folder already exists, and nothing goes online until `mda deploy`.
id: mda-init-creates-starter-project
section: build
tags: cli
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)

Q: What does `mda dev` do?
A: Runs your agent on your own machine and opens it in LangSmith Studio
W: Runs your agent in a preview deployment and opens it in LangSmith Studio
W: Runs your agent's evals on your own machine and opens them in LangSmith
W: Compiles your agent on your own machine and saves it without running it
E: `dev` stands for development: the agent runs on your own computer, and you try it out in Studio, a page in your browser. `mda deploy` puts it online, and `mda build` only compiles it.
id: mda-dev-runs-locally-in-studio
section: test
tags: cli
source: [Managed Agents: local development](https://docs.langchain.com/langsmith/python/managed-agents-local-development)
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)

Q: What does `mda deploy` do with your project?
A: Packages it and hosts it on LangSmith
W: Packages it and publishes it to PyPI
W: Compiles it locally, without hosting it
W: Pushes it to GitHub, where LangSmith runs it
E: To *deploy* is to put software on a server where others can use it. `mda deploy` uploads your project straight to LangSmith, LangChain's platform, which then runs it. Compiling it without hosting it is what `mda build` does.
id: mda-deploy-hosts-on-langsmith
section: deploy
tags: cli, deployment
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)
source: [Managed Agents: deploy an agent](https://docs.langchain.com/langsmith/python/managed-agents-deploy)

Q: Which word completes LangChain's formula **Agent = Model + ?**
A: Harness
W: Runtime
W: Framework
W: Memory
E: A *harness* is everything around the model that turns it into an agent: its instructions, its tools, its memory. A *runtime* keeps an agent running, and a *framework* helps you build one.
id: agent-equals-model-plus-harness
section: build
tags: harness, terminology
source: [LangChain: agents](https://docs.langchain.com/oss/python/langchain/agents)
source: [LangChain: runtimes, frameworks, and harnesses](https://docs.langchain.com/oss/python/concepts/products)

Q: You bring the business logic of a managed agent. What does Managed Agents bring?
A: The harness and the runtime
W: The harness and the model
W: The runtime and the model
W: The runtime, while you bring the harness
E: Managed Agents brings what is the same for every agent: the *harness*, the loop that plans and uses tools, and the *runtime*, the server that runs it. The model is yours to choose, so it's business logic.
id: managed-agents-provides-harness-and-runtime
section: build
tags: harness, terminology
source: [Managed Agents: overview](https://docs.langchain.com/langsmith/python/managed-agents-overview)

Q: Which argument does every call to `define_deep_agent` need?
A: `name`
W: `model`
W: `tools`
W: `system_prompt`
E: LangSmith needs the `name` to identify the agent, for example when an app calls it. The `model` and `tools` are optional, and the system prompt has its own file, `instructions.md`.
id: define-deep-agent-requires-name
section: build
tags: agent-definition
source: [Managed Agents: define an agent](https://docs.langchain.com/langsmith/python/managed-agents-agent-definition)

Q: In which project file do you put the API key of your agent's model provider?
A: `.env`
W: `agent.py`
W: `identity.py`
W: `pyproject.toml`
E: An API key is like a password, so it must stay out of the code that you share. `.env` is the file for secrets: Git ignores it, and `mda deploy` hands its values to your agent.
id: provider-api-key-goes-in-env
section: deploy
tags: deployment, project-structure
source: [Managed Agents: define an agent](https://docs.langchain.com/langsmith/python/managed-agents-agent-definition)
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)

Q: Which three parts make up a managed agent?
A: The business logic
A: The harness
A: The runtime
W: The framework
W: The checkpointer
W: The Context Hub
E: You write the *business logic*, such as the tools. The *harness* is the loop that uses them, and the *runtime* is the server that runs it all. Context Hub and the checkpointer only store data for them.
id: managed-agent-three-parts
type: multiple_select
section: build
tags: harness, terminology
source: [Managed Agents: overview](https://docs.langchain.com/langsmith/python/managed-agents-overview)

Q: Which of these belong to the **business logic** of a managed agent, the part that you provide?
A: The model it runs on
A: Its instructions
A: Its tools
A: Its skills
W: Its agent loop
W: Its API
W: Its server
E: *Business logic* is what makes your agent different: the model it uses, what it should do, and what it can do. The loop, API, and server are the same for every agent, so they come ready-made.
id: managed-agent-business-logic
type: multiple_select
section: build
tags: agent-definition, terminology
source: [Managed Agents: overview](https://docs.langchain.com/langsmith/python/managed-agents-overview)

Q: Which of these jobs belong to a managed agent's **harness**, and not to its runtime?
A: Letting the agent plan its work
A: Loading a skill when a task needs it
A: Letting the agent read and write files
W: Offering an API that clients can call
W: Saving a run so that it can resume later
W: Keeping the identities of users separate
E: The *harness* shapes how the agent works: it plans, loads *skills* (instructions for special tasks), and uses files. The *runtime* is the server around it, so whatever concerns other programs, interruptions, or users is its job.
id: harness-jobs-not-runtime
type: multiple_select
section: build
tags: harness, terminology
source: [Managed Agents: overview](https://docs.langchain.com/langsmith/python/managed-agents-overview)
source: [LangChain: runtimes, frameworks, and harnesses](https://docs.langchain.com/oss/python/concepts/products)

Q: Which of these does the managed **runtime** give your agent?
A: Runs that can resume after an interruption
A: An API that clients can call
A: Sandboxes where it can run code
A: Channels that connect it to services such as Slack
W: The loop that runs its tool calls
W: The summaries that shorten long conversations
W: The instructions that define its role
E: The *runtime* is the server side: it keeps the agent running and connects it to the world. The loop and the summaries belong to the *harness*, and the instructions are your own.
id: managed-runtime-features
type: multiple_select
section: deploy
tags: deployment, terminology
source: [Managed Agents: overview](https://docs.langchain.com/langsmith/python/managed-agents-overview)
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)

Q: Which `agent.py` defines a valid managed agent while adhering to runtime conventions?
A:
```python
from managed_deepagents import define_deep_agent

agent = define_deep_agent(
    name="research-assistant",
    model="anthropic:claude-sonnet-4-6",
)
```
W:
```python
from managed_deepagents import define_deep_agent

agent = define_deep_agent(
    model="anthropic:claude-sonnet-4-6",
    tools=[],
)
```
W:
```python
from managed_deepagents import define_deep_agent

research_assistant = define_deep_agent(
    name="research-assistant",
    model="anthropic:claude-sonnet-4-6",
)
```
W:
```python
from deepagents import define_deep_agent

agent = define_deep_agent(
    name="research-assistant",
    model="anthropic:claude-sonnet-4-6",
)
```
E: Three things must be right: `define_deep_agent` comes from `managed_deepagents`, it gets a `name`, and the result is called `agent`, because that's the variable Managed Agents looks for. Each wrong file misses one of them.
id: valid-agent-py
section: build
tags: agent-definition, project-structure
source: [Managed Agents: define an agent](https://docs.langchain.com/langsmith/python/managed-agents-agent-definition)
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)

Q: How does `mda deploy` pass the values in your `.env` file to the deployment?
A: As deployment secrets
W: As Docker build arguments
W: As files in Context Hub
W: As part of the uploaded archive
E: `.env` holds keys and passwords, so it stays out of the uploaded archive. LangSmith keeps its values as *secrets* for the running agent. Context Hub is for instructions and skills.
id: env-values-become-deployment-secrets
section: deploy
tags: cli, deployment
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)

Q: When you run `mda deploy`, the values in your `.env` file stay on your computer.
A: False
E: The deployed agent needs its keys too, so `mda deploy` passes them on as *deployment secrets*, except a few such as `LANGSMITH_API_KEY`. They only stay on your computer with `mda dev`, which runs your agent there.
id: env-values-reach-production
section: deploy
tags: cli, deployment
source: [Managed Agents: deploy an agent](https://docs.langchain.com/langsmith/python/managed-agents-deploy)
source: [Managed Agents: local development](https://docs.langchain.com/langsmith/python/managed-agents-local-development)

Q: "Deployment secret" and "workspace secret" are two names for the same thing.
A: False
E: A *deployment secret* belongs to one deployment: your agent on its server. A *workspace secret* belongs to a *workspace*, a team's own area in LangSmith, so all of the agents there can use it.
id: deployment-secret-vs-workspace-secret
section: deploy
tags: deployment, terminology
source: [LangSmith: workspace secrets](https://docs.langchain.com/langsmith/workspace-secrets)
source: [Deep Agents: going to production](https://docs.langchain.com/oss/python/deepagents/going-to-production)
source: [Managed Agents: deploy an agent](https://docs.langchain.com/langsmith/python/managed-agents-deploy)

Q: You import a middleware function in `agent.py` and pass it to `define_deep_agent`. What does the LangChain Academy course call this step?
A: Wiring it in
W: Mounting it
W: Compiling it
W: Binding it
E: Middleware is code that runs around an agent's steps. Managed Agents doesn't find it by itself, so you connect it to the agent, as with a wire. *Compiling* happens later, when the agent is built.
id: wiring-in-means-passing-to-definition
section: build
tags: agent-definition, terminology
source: [Managed Agents: middleware](https://docs.langchain.com/langsmith/python/managed-agents-middleware)
source: [Managed Agents: define an agent](https://docs.langchain.com/langsmith/python/managed-agents-agent-definition)

### Context

Q: Besides `agent.py`, which jobs can the files in a Managed Agents project have?
A: Giving the agent context
A: Holding application code
A: Turning on managed infrastructure
W: Recording the agent's past runs
W: Caching the model's answers
E: `instructions.md` is context, `tools/` holds code, and a file in `schedules/` turns on managed infrastructure: LangSmith then starts the agent at set times. A project only describes the agent, so it keeps no record of its runs.
id: project-file-roles
type: multiple_select
section: build
tags: project-structure
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)

Q: Which of these are part of an agent's **context** when the model decides what to do next?
A: The system prompt
A: The conversation so far
A: The results of earlier tool calls
W: The source code of its tools
W: The values in its `.env` file
W: The full text of all its skills
E: *Context* is the text that the model can read right now. It sees what a tool returns, but not its code, and only a short description of each skill. The keys in `.env` are for programs, not for the model.
id: what-counts-as-context
type: multiple_select
section: build
tags: context-engineering, terminology
source: [LangSmith: context engineering](https://docs.langchain.com/langsmith/context-engineering-concepts)
source: [LangChain: context engineering](https://docs.langchain.com/oss/python/langchain/context-engineering)

Q: Two agents use the same model and the same harness, yet one does much better work. What most likely makes the difference?
A: The quality of its context
W: The size of its context window
W: The number of its subagents
W: The length of its instructions
E: *Context* is everything the model gets to read, such as its instructions and what its tools found. When an agent fails, LangChain says, the right information was missing more often than the model was too weak.
id: context-quality-drives-results
section: build
tags: context-engineering
source: [LangChain: context engineering](https://docs.langchain.com/oss/python/langchain/context-engineering)
source: [LangSmith: context engineering](https://docs.langchain.com/langsmith/context-engineering-concepts)

Q: An agent's context is missing some details that its task needs. What is the most likely result?
A: It guesses, and its answer is less accurate
W: It pauses, and a person adds the details
W: It raises an error, and the run fails
W: It looks them up in Context Hub, and continues
E: The model still writes an answer from what it has. Nothing stops the run, and nobody is asked, unless the agent was built for that. LangChain calls missing context the main obstacle to reliable agents.
id: too-little-context-leads-to-guessing
section: build
tags: context-engineering
source: [LangChain: context engineering](https://docs.langchain.com/oss/python/langchain/context-engineering)

Q: Adding more information to an agent's context can make its answers worse, even while the context window still has room.
A: True
E: The model reads everything it's given, and what doesn't matter distracts it from what does. LangChain warns that even too many tools can overwhelm a model and lead to more errors. Room to spare doesn't change that.
id: too-much-context-buries-details
section: build
tags: context-engineering
source: [LangChain: context engineering](https://docs.langchain.com/oss/python/langchain/context-engineering)
source: [Deep Agents: context engineering](https://docs.langchain.com/oss/python/deepagents/context-engineering)

Q: Which parts of a Managed Agents project are its **managed context**?
A: `instructions.md`
A: `skills/`
W: `tools/`
W: `middleware/`
W: `identity.py`
E: *Context* is text that the agent reads, and LangSmith stores it in its Context Hub. Tools and middleware are *code*, which runs instead of being read. `identity.py` is configuration: it settles who may use the agent.
id: managed-context-files
type: multiple_select
section: build
tags: context-engineering, project-structure
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)

Q: What is a model's **context window**?
A: The most tokens it can read at once
W: The most tokens it can write in one answer
W: The most messages it can store in one thread
W: The longest time it can work on one task
E: Models read text in *tokens*, which are pieces of words. The context window is the maximum that fits into one request, shared by the instructions, the conversation, and the tool results. What doesn't fit, the model can't see.
id: context-window-definition
section: build
tags: context-engineering, terminology
source: [LangChain: what context is](https://docs.langchain.com/oss/python/concepts/context)

Q: How does the Deep Agents harness keep the context window from filling up?
A: It summarizes older messages when the window is about 85% full
A: It saves a huge tool result to a file, and shows the agent a preview and the path
W: It deletes older messages when the window is about 85% full
W: It cuts off a huge tool result, and tells the agent to call the tool again
W: It switches to a model with a larger window when the window is full
E: The *context window* is how much a model can read at once. Before it's full, the *harness*, the software around the model, moves huge results into files and sums up old messages. The originals are kept, so nothing is lost.
id: harness-context-compression
type: multiple_select
section: build
tags: context-engineering, defaults, harness
source: [Deep Agents: context engineering](https://docs.langchain.com/oss/python/deepagents/context-engineering)

Q: The Deep Agents harness has just summarized a long conversation. Which of these does the agent still have in its context?
A: What the user is trying to do
A: Which files it has created
A: What is left to do
A: The most recent messages in full
W: The older messages in full
W: The full text of the files it created
E: When a conversation gets too long for the model, a summary replaces the older messages, and only the newest stay. It says what the goal is, which files exist, and what's next. The full text is saved in a file.
id: what-a-summary-keeps
type: multiple_select
section: build
tags: context-engineering, harness
source: [Deep Agents: context engineering](https://docs.langchain.com/oss/python/deepagents/context-engineering)

Q: Which description fits `instructions.md`?
A: It defines the agent's role, rules, and style, and is loaded on every run
W: It explains how to do one repeatable task, and is loaded when a task needs it
W: It lists the tools the agent can call, and is loaded when a tool is called
W: It describes the project to developers, and is not loaded by the agent
E: It's the agent's job description: who it is and how it should behave. That matters for every task, so it's loaded on every run. A guide for one kind of task is a *skill*, loaded only when needed.
id: instructions-md-purpose
section: build
tags: context-engineering, instructions
source: [Managed Agents: instructions](https://docs.langchain.com/langsmith/python/managed-agents-instructions)

Q: Which of these belongs in `instructions.md`?
A:
```markdown
# Research Assistant

You find reliable sources, compare what they say,
and give clear, concise answers.

## Rules
- If sources disagree, say so.
```
W:
```markdown
---
name: compare-sources
description: Use when sources disagree.
---

# Compare Sources
1. List what each source claims.
2. Say where they disagree.
```
W:
```markdown
# Competitor Prices

Research our five main competitors today,
and save a one-page comparison of their
prices in `reports/prices.md`.
```
W:
```yaml
name: research-assistant
model: anthropic:claude-sonnet-4-6
tools:
  - search_web
interrupt_on:
  - publish_report
```
E: `instructions.md` says what holds for every task: the agent's role and its rules. Steps for one kind of task are a *skill*, a single assignment is a message to the agent, and model and tools are set in `agent.py`.
id: what-belongs-in-instructions-md
section: build
tags: instructions
source: [Managed Agents: instructions](https://docs.langchain.com/langsmith/python/managed-agents-instructions)
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)

Q: Good rules in `instructions.md` "define the hard cases". What does that mean?
A: They say what to do when the agent can't fully do what was asked
W: They list the requests that are too hard for the agent's model
W: They name the tools that need approval from a person first
W: They give a worked example for each kind of request
E: A hard case is when the agent can't fully do what was asked, for example because no good source exists. Without a rule, the model has to guess. With one, it knows what to do, such as saying so.
id: instructions-define-hard-cases
section: build
tags: instructions
source: [Managed Agents: instructions](https://docs.langchain.com/langsmith/python/managed-agents-instructions)

Q: Why is "Be careful with sources" a weak rule for `instructions.md`?
A: It's too vague for the agent to act on
W: It's too short for the agent to notice
W: It's about one task, so it belongs in a skill
W: It's about safety, so it belongs in middleware
E: A rule helps only if the agent knows what to do with it. "Careful" can mean anything, while "If sources disagree, say so" is clear. It does belong in the instructions, because it matters for every task.
id: vague-instruction-is-weak
section: build
tags: instructions
source: [Managed Agents: instructions](https://docs.langchain.com/langsmith/python/managed-agents-instructions)
source: [LangChain: context engineering](https://docs.langchain.com/oss/python/langchain/context-engineering)

Q: Which of these lines belong in the **Style** section of `instructions.md`?
A: Keep answers under 200 words.
A: Lead with the answer, then give the details.
W: If you can't find a reliable source, say so.
W: You are a research assistant for a product team.
W: Search the web before you answer a question.
E: Style is about how an answer reads: its length, its order, its tone. "You are a research assistant" describes the agent's role. What it must do, such as searching first or admitting a gap, is a rule.
id: instructions-style-section
type: multiple_select
section: build
tags: instructions
source: [Managed Agents: instructions](https://docs.langchain.com/langsmith/python/managed-agents-instructions)

Q: How does your `instructions.md` relate to the built-in prompt of the Deep Agents harness?
A: Both become part of the system prompt
W: Your file replaces the built-in prompt
W: The built-in prompt is used only without your file
W: Your file is sent as the first user message
E: The *system prompt* is what the model reads before anything else. The *harness*, the software around the model, has one of its own about using files and helpers. Your text is put in front of it, so both count.
id: instructions-join-built-in-prompt
section: build
tags: harness, instructions
source: [Deep Agents: context engineering](https://docs.langchain.com/oss/python/deepagents/context-engineering)
source: [Managed Agents: instructions](https://docs.langchain.com/langsmith/python/managed-agents-instructions)

Q: What is the main cost of a very long `instructions.md`?
A: It takes up part of the context window on every run
W: It is cut off after 500 lines, so later rules are lost
W: It is loaded only when needed, which adds a model call
W: It is summarized on every run, which loses details
E: The *context window*, the space for all that the model reads, is limited. Your instructions fill part of it on every run, needed or not. What only matters sometimes fits better in a *skill*, which is loaded when needed.
id: long-instructions-cost
section: build
tags: context-engineering, instructions
source: [Managed Agents: instructions](https://docs.langchain.com/langsmith/python/managed-agents-instructions)
source: [Deep Agents: context engineering](https://docs.langchain.com/oss/python/deepagents/context-engineering)

Q: A model can break a rule in `instructions.md`, even if the rule is clear.
A: True
E: Instructions are only text that the model reads, and it can still decide otherwise. A rule that must always hold belongs in code, for example as a *guardrail*: a check that runs whatever the model does.
id: instructions-are-not-enforced
section: build
tags: guardrails, instructions
source: [LangChain: guardrails](https://docs.langchain.com/oss/python/langchain/guardrails)
source: [LangChain: agents](https://docs.langchain.com/oss/python/langchain/agents)

Q: Which of these describes a **skill**?
A: A playbook for one repeatable task
W: A function the agent calls to take an action
W: A specialized agent that takes over a task
W: A rule the agent follows on every run
E: A *skill* is like a recipe: the steps for one kind of task, read when needed. A function that the agent calls is a *tool*, and a helper that takes over a task is a *subagent*.
id: skill-definition
section: build
tags: skills, terminology
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)

Q: You want to add a skill called `release-notes`. Which of these does it need?
A: A folder named `release-notes`
A: A `SKILL.md` file
W: A `scripts/` folder
W: A `references/` folder
W: An import in `agent.py`
E: A skill is a folder with a `SKILL.md` in it, and the name of the folder is the name of the skill. `scripts/` and `references/` are optional extras. Managed Agents finds skills by itself, without an import.
id: skill-required-files
type: multiple_select
section: build
tags: project-structure, skills
source: [Agent Skills: specification](https://agentskills.io/specification)
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)

Q: Which part of a skill is in the agent's context from startup?
A: Its `name` and `description`
W: Its `name` and its list of files
W: Its `description` only
W: Its whole `SKILL.md`
E: To choose a skill, the agent must know what it's called and what it's for. It reads the rest of the `SKILL.md` only when a task matches, and other files only when the skill asks for them.
id: skill-metadata-loads-at-startup
section: build
tags: context-engineering, skills
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)

Q: What is the **frontmatter** of a `SKILL.md` file?
A: The header with its `name` and `description`
W: The first heading, and the text below it
W: The list of the skill's supporting files
W: The first step of the skill's instructions
E: *Frontmatter* is a short header at the top of a text file, between two lines of `---`. In a `SKILL.md`, it holds the `name` and `description`, which the agent always sees. The instructions come after it.
id: skill-frontmatter-definition
section: build
tags: skills, terminology
source: [Agent Skills: specification](https://agentskills.io/specification)
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)

Q: A long procedure in `instructions.md` is needed in only a few conversations. What do you gain by moving it into a skill?
A: It takes up context only when a task needs it
W: It can be edited in Context Hub without a redeploy
W: It is followed more strictly than an instruction
W: It stays in context when older messages are summarized
E: The model reads `instructions.md` on every run. Of a *skill*, it sees only the name and description until a task needs the rest. Both are only text, so skills aren't stricter, and both can be edited in Context Hub.
id: skill-advantage-over-instructions
section: build
tags: context-engineering, instructions, skills
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)

Q: A `SKILL.md` file can instruct an agent to call a specific tool by name.
A: True
E: A *skill* is a written guide for one kind of task. Its steps can name the *tools* to use, the functions that the agent can call, as in "Use `query_db` to look up relevant records".
id: skill-can-name-a-tool
section: build
tags: skills, tool-calling
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)

Q: A `SKILL.md` can only refer to files in the skill's own folder, so it can't send the agent to a web page.
A: False
E: A skill is a written guide, and a guide can name any address. LangChain's own example tells the agent to read a page of the LangChain documentation. The agent only needs a tool that can open web pages.
id: skill-can-link-to-web-pages
section: build
tags: skills
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)
source: [Agent Skills: specification](https://agentskills.io/specification)

Q: Which of these is a valid `skills/brand-guidelines/SKILL.md`?
A:
```markdown
---
name: brand-guidelines
description: Use when writing anything for customers, like emails.
---

# Brand Guidelines
- Primary color: #0066CC
- Speak to the customer as "you".
```
W:
```markdown
name: brand-guidelines
description: Use when writing anything for customers, like emails.

# Brand Guidelines
- Primary color: #0066CC
- Speak to the customer as "you".
```
W:
```markdown
---
name: brand-guidelines
---

# Brand Guidelines
Use when writing anything for customers, like emails.
- Primary color: #0066CC
- Speak to the customer as "you".
```
W:
```markdown
---
name: Brand Guidelines
description: Use when writing anything for customers, like emails.
---

# Brand Guidelines
- Primary color: #0066CC
- Speak to the customer as "you".
```
E: The header must stand between two lines of `---` and have both a `name` and a `description`. A name has only lowercase letters, numbers, and hyphens, and matches the skill's folder, so `Brand Guidelines` isn't valid.
id: valid-skill-md
section: build
tags: skills
source: [Agent Skills: specification](https://agentskills.io/specification)
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)

Q: Your agent has 40 skills, and the user's request matches one of them. What has the agent loaded once it follows that skill?
A: 40 names and descriptions, and one full `SKILL.md`
W: One name and description, and one full `SKILL.md`
W: 40 full `SKILL.md` files, but no supporting files
W: 40 names and descriptions, but no full `SKILL.md`
E: To pick the right skill, the agent has to know all 40, but a name and a description are enough for that. It opens the full `SKILL.md` only for the one that it follows.
id: skill-loading-with-many-skills
section: build
tags: context-engineering, skills
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)
source: [Agent Skills: specification](https://agentskills.io/specification)

Q: Why does the wording of a skill's `description` matter so much?
A: The agent uses it to decide whether the skill applies
W: The agent uses it instead of the skill's instructions
W: It decides which tools the skill is allowed to call
W: It is the only part of the skill that users can see
E: At first, the agent sees only the name and `description` of each skill. It compares them with the task to decide which one to open. If the wording is vague, it may open the wrong skill, or none.
id: skill-description-drives-selection
section: build
tags: skills
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)

Q: A skill's `description` says what the skill does. What else should it say?
A: When to use the skill
W: Which model to use for it
W: Which files the skill has
W: How long the skill takes
E: The agent compares the `description` with its task to decide whether to open the skill. So it needs the occasion too, as in "Use when working with PDF documents". The rest it learns once the skill is open.
id: skill-description-says-when
section: build
tags: skills
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)
source: [Agent Skills: specification](https://agentskills.io/specification)

Q: What is **progressive disclosure**?
A: Showing a short summary first, and the details only when needed
W: Showing everything first, and removing the parts not needed
W: Splitting a task into steps, and showing one step at a time
W: Streaming an answer to the user while the model writes it
E: To *disclose* is to reveal. An agent first sees just the name and description of each *skill*, a guide for one kind of task. It opens the full text only when it's needed, so the model reads less.
id: progressive-disclosure-definition
section: build
tags: context-engineering, skills, terminology
source: [Agent Skills: specification](https://agentskills.io/specification)
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)

Q: Which fields must every skill have in its metadata?
A: `name`
A: `description`
W: `version`
W: `license`
W: `allowed-tools`
E: The `name` says which skill it is, and the `description` when to use it. Without them, the agent couldn't choose it. A version, a license, and pre-approved tools (`allowed-tools`) are optional.
id: skill-metadata-required-fields
type: multiple_select
section: build
tags: skills
source: [Agent Skills: specification](https://agentskills.io/specification)

Q: A skill's `name` and `description` take up context even in model calls that have nothing to do with the skill.
A: True
E: The agent can only choose a skill it knows about. So the name and description of every skill are in the *system prompt*, the text that the model gets with each call. That's why they should be short.
id: skill-metadata-in-every-model-call
section: build
tags: context-engineering, skills
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)

Q: Which part of a skill are its **instructions**?
A: The body of its `SKILL.md`
W: The `description` in its frontmatter
W: The files in its `references/` folder
W: The part of `instructions.md` that names it
E: A `SKILL.md` has two parts. The header, with the name and description, says when to use the skill. The text after it, the *body*, says what to do. The files in `references/` only add details.
id: skill-instructions-definition
section: build
tags: skills, terminology
source: [Agent Skills: specification](https://agentskills.io/specification)

Q: What makes an agent load the full instructions of a skill?
A: A task that matches the skill's description
W: A context window that is about 85% full
W: A call to one of the tools that the skill names
W: A new conversation, before the first model call
E: From the start, the agent knows what each skill is for, because it sees the descriptions. When a task matches one, it opens that skill's full text. Loading them all in advance would only give the model more to read.
id: skill-instructions-load-trigger
section: build
tags: context-engineering, skills
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)
source: [Agent Skills: specification](https://agentskills.io/specification)

Q: Your project has a skill in `skills/report/`. Which of these are the skill's **supporting files**?
A: `skills/report/scripts/extract.py`
A: `skills/report/references/style-guide.md`
A: `skills/report/assets/template.md`
W: `skills/report/SKILL.md`
W: `skills/summary/references/tone.md`
W: `tools/report.py`
E: They are all the files in the skill's own folder except its `SKILL.md`: scripts, reference texts, templates. `skills/summary/` is a different skill, and `tools/` is for functions that the agent can call.
id: skill-supporting-files
type: multiple_select
section: build
tags: project-structure, skills
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)
source: [Agent Skills: specification](https://agentskills.io/specification)

Q: An agent has just opened a skill's `SKILL.md`. When does it load the files in the skill's `references/` folder?
A: When the `SKILL.md` tells it to use them
W: At the same moment as the `SKILL.md`
W: Before the `SKILL.md`, at startup
W: After the `SKILL.md`, on its next model call
E: Skills load in layers, so that the model never reads more than it needs. First the agent sees only the name and description, then it opens the `SKILL.md`, and other files follow when the instructions there ask for them.
id: supporting-files-load-when-told
section: build
tags: context-engineering, skills
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)
source: [Agent Skills: specification](https://agentskills.io/specification)

Q: Which of these are true of a **skill**, but not of a **tool**?
A: The agent reads it, instead of calling it
A: It can say which tools to use, and in which order
W: The agent calls it with arguments
W: It returns a result when its code finishes
W: Its schema tells the model how to call it
E: A *skill* is text: a guide that the agent reads and then follows, including which tools to use. A *tool* is code: the agent calls it with arguments, its input, and gets back a result.
id: skill-compared-with-tool
type: multiple_select
section: build
tags: skills, terminology, tool-calling
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)

Q: What goes in the `scripts/` folder of a skill?
A: Code the agent can run when it uses the skill
W: Code that runs each time the skill is loaded
W: Tests that check the skill before each deploy
W: Prompts that the skill sends to a subagent
E: Some steps need exact code rather than a model's judgment, such as converting a file. That code lies ready in `scripts/`. Nothing in there runs by itself: the agent runs it when the skill's instructions say so.
id: skill-scripts-folder
section: build
tags: project-structure, skills
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)
source: [Agent Skills: specification](https://agentskills.io/specification)

Q: Your `arxiv-search` skill comes with `scripts/search.py`. Which step in its `SKILL.md` lets the agent use the script?
A: Copy `scripts/search.py` into your sandbox, then run it with the user's query.
W: Import `scripts/search.py` in `agent.py`, then pass its function in `tools`.
W: Show `scripts/search.py` to the user, then ask them to paste its output.
W: Read `scripts/search.py`, then work out what it would print for the query.
E: The agent can only run a script in its *sandbox*, an isolated computer of its own. The skill's files aren't in there at first, so the script has to be copied in. Reading it and guessing the output isn't enough.
id: skill-step-that-runs-a-script
section: build
tags: skills
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)

Q: A skill tells your agent to run a Python script. What does the agent need for that?
A: A sandbox
W: A subagent
W: An MCP server
W: An `@tool` decorator
E: Reading a script is easy, but running it takes a computer. A *sandbox* gives the agent one of its own, isolated from everything else. An `@tool` decorator is for functions that the agent calls, not for scripts.
id: skill-scripts-need-a-sandbox
section: build
tags: skills, tool-calling
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: Which page defines the open standard for Agent Skills?
A: https://agentskills.io/specification
W: https://modelcontextprotocol.io/specification
W: https://docs.langchain.com/oss/python/deepagents/skills
W: https://agents.md
E: *Agent Skills* is an open standard: different products can use the same skills. So it has a website of its own. LangChain's page only shows how Deep Agents, its software for building agents, uses the standard.
id: agent-skills-standard-page
section: build
tags: skills
source: [Agent Skills: specification](https://agentskills.io/specification)
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)

Q: Which of these are good reasons to write a skill?
A: You keep repeating the same guidelines for one kind of task
A: A long procedure matters for only a few of the agent's tasks
W: The agent should follow a short rule in every conversation
W: The agent needs live data from your company's API
W: A person has to approve every payment
E: A *skill* is a guide that the agent opens when a task needs it. Short rules for every conversation belong in the instructions, live data needs a *tool*, a function that fetches it, and approvals are a setting in `agent.py`.
id: when-to-write-a-skill
type: multiple_select
section: build
tags: context-engineering, skills
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)
source: [Deep Agents: skills](https://docs.langchain.com/oss/python/deepagents/skills)
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)

Q: You add `skills/release-notes/SKILL.md` to your project. What do you change in `agent.py` so that the agent finds the skill?
A: Nothing
W: Add `skills=["release-notes"]`
W: Import the skill, and add it to `tools`
W: Add `"/skills/"` to `routes`
E: Managed Agents looks through the `skills/` folder by itself, and shows the agent the name and description of each skill in it. Only code, such as a tool, must be imported in `agent.py`.
id: skills-need-no-agent-py-change
section: build
tags: agent-definition, project-structure, skills
source: [Managed Agents: skills](https://docs.langchain.com/langsmith/python/managed-agents-skills)
source: [Managed Agents: define an agent](https://docs.langchain.com/langsmith/python/managed-agents-agent-definition)

Q: While it runs, a managed agent can use its file tools to improve its own `instructions.md` and skills.
A: False
E: Both are read-only for the agent, so it can't rewrite its own rules. People change them, in the project or in LangSmith's Context Hub. What the agent learns on its own goes into a separate *memory*.
id: agent-cannot-edit-instructions-or-skills
section: build
tags: guardrails, instructions, skills
source: [Managed Agents: Context Hub](https://docs.langchain.com/langsmith/python/managed-agents-context-hub)
source: [Managed Agents: instructions](https://docs.langchain.com/langsmith/python/managed-agents-instructions)

### Context Hub

Q: Your team opens a managed agent's **Context Hub** in LangSmith. Which of these can they edit there?
A: The agent's instructions
A: The agent's skills
W: The agent's tools
W: The agent's middleware
W: The agent's MCP servers
E: Context Hub holds the texts that guide an agent, so that a team can change them in LangSmith without touching code. Tools, middleware, and MCP servers belong to the agent's program, and change only with a new deploy.
id: context-hub-contents
type: multiple_select
section: build
tags: context-engineering, project-structure
source: [Managed Agents: Context Hub](https://docs.langchain.com/langsmith/python/managed-agents-context-hub)

Q: You edit a deployed agent's instructions in Context Hub. The agent uses the new version only after the next `mda deploy`.
A: False
E: That's what Context Hub is for: the instructions are stored apart from the code, so an edit applies without a deploy. To keep it for good, change your project too, because the next deploy syncs the project's files again.
id: context-hub-edits-need-no-redeploy
section: deploy
tags: deployment, instructions
source: [Managed Agents: Context Hub](https://docs.langchain.com/langsmith/python/managed-agents-context-hub)

Q: What happens when you save a change to a file in Context Hub?
A: LangSmith saves it as a new commit in the agent's Context Hub repo
W: LangSmith pushes it as a new commit to your project's GitHub repo
W: LangSmith keeps it as a draft until the next `mda deploy`
W: LangSmith replaces the file, and the old version is gone
E: A *commit* is a saved version of your files, as in Git. Context Hub makes one for each save and keeps the earlier ones, so you can look them up. Your GitHub project is separate and doesn't change.
id: context-hub-save-creates-commit
section: deploy
tags: deployment
source: [LangSmith: use the Context Hub](https://docs.langchain.com/langsmith/use-the-context-hub)
source: [LangSmith: context engineering](https://docs.langchain.com/langsmith/context-engineering-concepts)

Q: A support lead wants to reword one sentence in a deployed agent's instructions. What is the fastest way that works?
A: Edit the file in Context Hub
W: Edit the file in Context Hub, then run `mda deploy`
W: Edit the file in the Git repo, then run `mda pull`
W: Edit the file in the Git repo, then run `mda dev`
E: An edit in Context Hub reaches the deployed agent without a deploy. `mda pull` copies from Context Hub to your project, so it's the wrong direction, and `mda dev` only runs the agent on your own computer.
id: fastest-way-to-edit-deployed-instructions
section: deploy
tags: cli, deployment, instructions
source: [Managed Agents: Context Hub](https://docs.langchain.com/langsmith/python/managed-agents-context-hub)
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)

Q: Someone edited `instructions.md` in Context Hub after your last deploy. What happens when you run `mda deploy` in your terminal?
A: It asks whether to overwrite their version, and keeps it by default
W: It asks whether to overwrite their version, and does so by default
W: It overwrites their version with yours, without asking
W: It merges both versions into one, without asking
E: Both your project and Context Hub have a copy of the file, so a deploy could wipe out someone's edit. The command stops and asks first. Its default answer is "No", which keeps the version in Context Hub.
id: deploy-with-context-hub-conflict
section: deploy
tags: cli, defaults, deployment
source: [Managed Agents: Context Hub](https://docs.langchain.com/langsmith/python/managed-agents-context-hub)

Q: Skills that you edit while `mda dev` is running stay on your machine: the Context Hub of your deployed agent doesn't change.
A: True
E: `mda dev` runs the agent on your own computer, so you can try things out. It makes a local stand-in for Context Hub, and the real one stays as it is until you run `mda deploy`.
id: mda-dev-uses-a-local-context-hub
section: test
tags: cli, deployment
source: [Managed Agents: local development](https://docs.langchain.com/langsmith/python/managed-agents-local-development)

### Tools and Middleware

#### Tools

Q: Which of these is a **tool**?
A: A function the agent can call to act or to get information
W: A file the agent reads to learn how to do one kind of task
W: A hook that runs around each of the agent's model calls
W: A server that offers functions the agent can call
E: A model alone only writes text. A *tool* is a function it can ask for, such as a search or sending email. A guide that it reads is a *skill*, and a server that offers tools is an *MCP server*.
id: tool-definition
section: build
tags: terminology, tool-calling
source: [LangChain: tools](https://docs.langchain.com/oss/python/langchain/tools)

Q: Finish the sentence: tools turn a model that talks into an agent that...
A: acts
W: plans
W: learns
W: remembers
E: On its own, a model can only write. With tools it can do things: look up live data, run code, change a record. Planning is something that it can also do in words alone.
id: tools-let-an-agent-act
section: build
tags: terminology, tool-calling
source: [LangChain: tools](https://docs.langchain.com/oss/python/langchain/tools)
source: [LangChain: agents](https://docs.langchain.com/oss/python/langchain/agents)

Q: The model asks for a call to one of your own Python tools. What runs the function?
A: The harness
W: The model
W: The model provider
W: Context Hub
E: A model can only write text, so it can't run code. It writes down which function it wants and with what input. The *harness*, the software around the model, runs that function and hands back the result.
id: harness-runs-tool-calls
section: build
tags: harness, tool-calling
source: [LangChain: agents](https://docs.langchain.com/oss/python/langchain/agents)
source: [LangChain: models](https://docs.langchain.com/oss/python/langchain/models)

Q: A tool call finishes without an error. What does the model see of it?
A: Its result, which the harness adds to the context
W: Its code and its result, which the harness adds to the context
W: Only that it worked, until the model asks for the result
W: A summary of its result, which another model writes
E: The *harness*, the software around the model, runs the tool and adds the result to the conversation. The model reads the result itself, not a summary, and decides what's next. It never sees the tool's code.
id: tool-result-joins-context
section: build
tags: context-engineering, tool-calling
source: [LangChain: tools](https://docs.langchain.com/oss/python/langchain/tools)
source: [LangChain: models](https://docs.langchain.com/oss/python/langchain/models)

Q: A tool's result has just reached the model. What can the model do next?
A: Call another tool
A: Answer the user
W: Undo the tool call
W: Change the tool's result
W: Change its system prompt
E: An agent works in a loop: the model reads a result, then calls another tool or gives its answer. What has been done stays done, and the result and the system prompt are only there for it to read.
id: model-choices-after-a-tool-call
type: multiple_select
section: build
tags: tool-calling
source: [LangChain: agents](https://docs.langchain.com/oss/python/langchain/agents)

Q: Your agent has no custom tools and no MCP servers. Which of these tools does it still get from the Deep Agents harness?
A: `read_file`
A: `edit_file`
A: `grep`
A: `task`
W: `web_search`
W: `call_api`
W: `send_email`
E: The *harness*, the software around the model, brings tools for files, such as reading, changing, and searching them, and `task`, which starts a helper agent. Anything that reaches the outside world, such as email, you add yourself.
id: harness-built-in-tools
type: multiple_select
section: build
tags: defaults, harness, tool-calling
source: [Deep Agents: overview](https://docs.langchain.com/oss/python/deepagents/overview)
source: [Deep Agents: tools](https://docs.langchain.com/oss/python/deepagents/tools)

Q: Managed Agents sorts the files in a project into kinds. Which kind is `tools/search.py`?
A: Application code
W: Managed context
W: Managed configuration
W: Dependencies and secrets
E: Everything in `tools/` is ordinary Python that you write, like the rest of an application. *Managed context* is text such as `instructions.md`, and *managed configuration* turns on a feature, such as a schedule.
id: custom-tools-are-application-code
section: build
tags: project-structure, tool-calling
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)

Q: Which of these give a managed agent new tools?
A: Writing them yourself in Python
A: Connecting to an MCP server
W: Describing them in `instructions.md`
W: Adding them to Context Hub
W: Listing them in `pyproject.toml`
E: You can write a tool as a Python function, or connect to an *MCP server*, which offers finished ones. Instructions can only mention a tool, Context Hub stores no code, and `pyproject.toml` lists the packages to install.
id: ways-to-add-tools
type: multiple_select
section: build
tags: project-structure, tool-calling
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)
source: [Managed Agents: MCP servers](https://docs.langchain.com/langsmith/python/managed-agents-mcp-connectors)

Q: Where do you put the tools that you write for a managed agent?
A: In `tools/`, at the root of the project
W: In `middleware/`, at the root of the project
W: In `scripts/`, inside the skill that uses them
W: In `skills/tools/`, next to the skills
E: A *tool* is a function that the agent can call, and Managed Agents expects yours in `tools/`. `middleware/` is for code that runs around the agent's steps, and `scripts/` for files that belong to a single skill.
id: custom-tools-folder
section: build
tags: project-structure, tool-calling
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)

Q: Which decorator turns a Python function into a LangChain tool?
A: `@tool`
W: `@mcp.tool`
W: `@function_tool`
W: `@wrap_tool_call`
E: A *decorator* is a marker that you put right before a Python function, starting with `@`. LangChain's `@tool` turns the function into a tool that an agent can call. `@wrap_tool_call` is for code that runs around such calls.
id: tool-decorator
section: build
tags: tool-calling
source: [LangChain: tools](https://docs.langchain.com/oss/python/langchain/tools)

Q: Which parts of a `@tool` function end up in the schema that the model sees?
A: Its name
A: Its arguments
A: Its docstring
W: Its body
W: Its imports
W: Its file name
E: The *schema* is what the model learns about a tool: its name, what it does, and what input it takes. The *docstring*, the text right under the function's first line, becomes the description. The code itself stays hidden.
id: tool-schema-parts
type: multiple_select
section: build
tags: context-engineering, tool-calling
source: [LangChain: tools](https://docs.langchain.com/oss/python/langchain/tools)

Q: Before a model calls a tool, it reads the tool's Python code to learn what the tool does.
A: False
E: The model sees only a tool's *schema*: its name, its description, and the input it takes. That's why the description matters so much. The code inside stays with the agent, which runs it.
id: model-does-not-see-tool-code
section: build
tags: context-engineering, tool-calling
source: [LangChain: tools](https://docs.langchain.com/oss/python/langchain/tools)

Q: Why does a `@tool` function need type hints on its arguments?
A: They define the tool's input schema
W: They define who may call the tool
W: They let the tool run asynchronously
W: They take the place of its docstring
E: A *type hint* says what kind of value an argument takes, as in `limit: int` for a whole number. LangChain builds the tool's *input schema* from these hints, so that the model knows what to fill in.
id: tool-type-hints-define-schema
section: build
tags: tool-calling
source: [LangChain: tools](https://docs.langchain.com/oss/python/langchain/tools)

Q: The Deep Agents harness finds the functions you save in `tools/` by itself, so you don't import them in `agent.py`.
A: False
E: Managed Agents finds skills by itself, but not tools. A tool is code, so you import it in `agent.py` and add it to the `tools` list. Until then, the agent doesn't know that it exists.
id: custom-tools-are-not-discovered
section: build
tags: agent-definition, project-structure, tool-calling
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)

Q: You wrote a `search_web` tool in `tools/search.py`. What makes your agent able to call it?
A: Importing it in `agent.py`, and passing it in `tools`
W: Importing it in `tools/mcp.py`, and passing it in `servers`
W: Naming it in `instructions.md`, and saying when to call it
W: Saving it in `tools/`, and restarting `mda dev`
E: Saving a function in `tools/` isn't enough: `agent.py` must import it and list it in `tools`. That list says what the agent may call. `tools/mcp.py` is only for tools that run on another server.
id: custom-tool-import-and-pass
section: build
tags: agent-definition, tool-calling
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)

Q: A model has to see the result of one tool call before it can ask for another.
A: False
E: A model can ask for several calls at once, for example the weather in Boston and in Tokyo. Neither needs the other's result, so waiting would only take longer. It has to wait only when one call builds on another.
id: several-tool-calls-in-one-turn
section: build
tags: tool-calling
source: [LangChain: models](https://docs.langchain.com/oss/python/langchain/models)
source: [LangChain: tools](https://docs.langchain.com/oss/python/langchain/tools)

Q: In one turn, the model asks for the weather in three cities, with three calls to the same tool. How does the agent run them?
A: In parallel
W: One after another
W: One per turn
W: As one merged call
E: The three calls don't depend on each other, so the agent runs them at the same time, which is faster. Each stays a call of its own, with its own city and its own result.
id: tool-calls-run-in-parallel
section: build
tags: tool-calling
source: [LangChain: models](https://docs.langchain.com/oss/python/langchain/models)
source: [LangChain: tools](https://docs.langchain.com/oss/python/langchain/tools)

Q: The model calls three tools in one turn. Two finish in a second, and the third takes a minute. When does the model see the results?
A: All three after a minute
W: Two after a second, and the third after a minute
W: Two after a second, and the third on the next user message
W: Each one when the model asks for it
E: The three tools run at the same time, but the model waits until the whole group is done. Then it reads all the results at once and decides what's next. So the slowest tool sets the pace.
id: parallel-tool-results-arrive-together
section: build
tags: tool-calling
source: [LangChain: tools](https://docs.langchain.com/oss/python/langchain/tools)

#### MCP

Q: What does **MCP** stand for?
A: Model Context Protocol
W: Model Connection Protocol
W: Managed Context Protocol
W: Model Capability Protocol
E: A *protocol* is an agreed way for programs to talk to each other. This one connects AI *models* with outside tools and data, which give them *context*: the information that they work with.
id: mcp-stands-for
section: build
tags: terminology
source: [MCP: what it is](https://modelcontextprotocol.io/docs/getting-started/intro)

Q: What is MCP?
A: An open standard for connecting agents to external tools
W: An open standard for connecting agents to other agents
W: A LangChain library for writing tools in Python
W: A LangSmith service for hosting your own tools
E: MCP is like a USB-C port for AI: one standard plug between an AI app and outside systems, such as a calendar or a database. It's open to everyone, so it isn't a product of LangChain.
id: mcp-definition
section: build
tags: terminology, tool-calling
source: [MCP: what it is](https://modelcontextprotocol.io/docs/getting-started/intro)
source: [LangChain: MCP](https://docs.langchain.com/oss/python/langchain/mcp)

Q: Your agent uses tools from a remote MCP server run by Linear. In the terms of MCP, who has which role?
A: Your agent's app is the host, with a client for Linear
W: Linear is the host, and your agent's app is a client
W: Your agent's app is the host, and Linear is a client
W: The model is the host, and your agent's app is a client
E: The *host* is the AI app itself. For each server it connects to, it creates a *client*, the part that keeps up that one connection. Linear offers the tools, so it's the *server*.
id: mcp-host-and-client
section: build
tags: terminology
source: [MCP: architecture](https://modelcontextprotocol.io/docs/learn/architecture)

Q: An agent connects to an MCP server and asks for its tools. What does the server's list say about them?
A: What they are called
A: Which arguments they take
W: Which code they run
W: Which results they returned before
W: Which agents use them
E: The list tells the agent what it needs to call a tool: its name, what it does, and what input it takes. How the tool works inside stays on the server, and it doesn't report who else uses it.
id: mcp-server-lists-tool-schemas
type: multiple_select
section: build
tags: tool-calling
source: [MCP: architecture](https://modelcontextprotocol.io/docs/learn/architecture)
source: [LangChain: MCP](https://docs.langchain.com/oss/python/langchain/mcp)

Q: An agent calls a tool on an MCP server. Where does the tool run, and what does the agent get back?
A: It runs on the server, and the agent gets the result
W: It runs on the server, and the agent gets a new list of tools
W: It runs in the agent, after the server has sent the code
W: It runs in the agent, and the server checks the result
E: The agent sends the name of the tool and its input, and the server does the work and sends back the result. It's like ordering in a restaurant: you get the dish, not the recipe.
id: mcp-server-returns-tool-result
section: build
tags: tool-calling
source: [MCP: architecture](https://modelcontextprotocol.io/docs/learn/architecture)
source: [LangChain: MCP](https://docs.langchain.com/oss/python/langchain/mcp)

Q: How do you connect a managed agent to an MCP server?
A: Declare the server with `define_mcp` in `tools/mcp.py`
W: Declare the server with `@tool` in `tools/mcp.py`
W: List the server's URL under `tools` in `agent.py`
W: List the server's URL in an `mcp.json` file
E: An *MCP server* is a program that offers finished tools. Managed Agents looks for such servers in just one place, `tools/mcp.py`, where `define_mcp` lists their addresses. `@tool` is for functions that you write yourself.
id: mcp-servers-declared-in-tools-mcp
section: build
tags: project-structure, tool-calling
source: [Managed Agents: MCP servers](https://docs.langchain.com/langsmith/python/managed-agents-mcp-connectors)

Q: Managed Agents offers built-in web search through an MCP server. Which company's search does it use?
A: Parallel
W: Tavily
W: Exa
W: Brave
E: The company behind the built-in search is called Parallel. LangSmith runs the connection, so you don't need an account or a key there. If you prefer another search, you can add it as a tool.
id: built-in-web-search-provider
section: build
tags: tool-calling
source: [Managed Agents: web search](https://docs.langchain.com/langsmith/python/managed-agents-search)

Q: After you declare an MCP server in `tools/mcp.py`, you still have to add it to `tools` in `agent.py`.
A: False
E: Managed Agents reads `tools/mcp.py` by itself, connects to the servers in it, and gives their tools to the agent. Only the tools that you write yourself must be imported and listed in `agent.py`.
id: mcp-needs-no-agent-py-change
section: build
tags: agent-definition, tool-calling
source: [Managed Agents: MCP servers](https://docs.langchain.com/langsmith/python/managed-agents-mcp-connectors)

Q: Your `tools/mcp.py` declares a server called `docs`, which offers a tool called `search`. Which name does the agent see?
A: `docs_search`
W: `search_docs`
W: `docs.search`
W: `search`
E: Two servers could both offer a tool called `search`. To tell them apart, Managed Agents puts the name of the server and an underscore in front. The agent sees only this longer name.
id: mcp-tool-name-prefix
section: build
tags: defaults, tool-calling
source: [Managed Agents: MCP servers](https://docs.langchain.com/langsmith/python/managed-agents-mcp-connectors)

Q: An MCP server offers 30 tools, and your agent should get only two of them. What do you add to that server's config?
A: `include_tools`, with the names of the two
W: `exclude_tools`, with the names of the two
W: `interrupt_on`, with the names of the other 28
W: `tools`, with the names of the two
E: By default, an agent gets every tool that the server offers. `include_tools` lists the ones to keep, and `exclude_tools` the ones to leave out. `interrupt_on` hides nothing: it makes the agent ask before it uses a tool.
id: mcp-include-tools
section: build
tags: guardrails, tool-calling
source: [Managed Agents: MCP servers](https://docs.langchain.com/langsmith/python/managed-agents-mcp-connectors)

Q: `tools/mcp.py` is **managed configuration**. What does that mean?
A: It takes effect because it exists, without an import in `agent.py`
W: It takes effect after you import it in `agent.py`, like a tool
W: It is written by `mda deploy`, so you don't edit it yourself
W: It is copied to Context Hub, so your team can edit it there
E: Managed Agents looks for certain files and turns on a feature when it finds them. `tools/mcp.py` is one: it says which MCP servers to connect to. You write it yourself, and it isn't copied to Context Hub.
id: mcp-py-is-managed-configuration
section: build
tags: project-structure, terminology
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)
source: [Managed Agents: MCP servers](https://docs.langchain.com/langsmith/python/managed-agents-mcp-connectors)

#### Human in the Loop

Q: A clear rule in `instructions.md` is enough to make sure that a person approves every refund before the agent sends it.
A: False
E: Instructions are only text, and a model can overlook a rule. To be sure, the pause must be in the code: `interrupt_on` stops the agent before the refund, whatever the model decides.
id: instructions-cannot-require-approval
section: build
tags: guardrails, instructions
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)
source: [LangChain: guardrails](https://docs.langchain.com/oss/python/langchain/guardrails)

Q: What does **human in the loop** mean for an agent?
A: It pauses before a sensitive action until a person decides
W: It reports to a person after each sensitive action
W: It hands the conversation to a person when it gets stuck
W: It improves its answers with ratings from a person
E: Some steps can't be undone, such as a payment or a deleted file. With a *human in the loop*, the agent stops before such a step and waits for a decision. A report afterwards would come too late.
id: human-in-the-loop-definition
section: build
tags: guardrails, terminology
source: [LangChain: human in the loop](https://docs.langchain.com/oss/python/langchain/human-in-the-loop)
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)

Q: Which argument of `define_deep_agent` makes the agent wait for approval before it calls `send_email`?
A: `interrupt_on={"send_email": True}`
W: `interrupt_on=["send_email"]`
W: `permissions={"send_email": "ask"}`
W: `middleware={"send_email": "approve"}`
E: To *interrupt* is to pause the agent. `interrupt_on` takes the name of each tool and whether to pause before it, here `True` for `send_email`. `permissions` is about something else: which files the agent may read or change.
id: interrupt-on-requires-approval
section: build
tags: agent-definition, guardrails, tool-calling
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)
source: [Deep Agents: human in the loop](https://docs.langchain.com/oss/python/deepagents/human-in-the-loop)
source: [Managed Agents: define an agent](https://docs.langchain.com/langsmith/python/managed-agents-agent-definition)

Q: An agent's tool call is waiting for a person. Which of these can the person choose?
A: Approve
A: Edit
A: Reject
W: Postpone
W: Delegate
E: Before a risky step, such as sending an email, an agent can stop and ask. The person can let it go ahead, correct the details first, or refuse. Until someone decides, the agent simply waits, so nothing needs postponing.
id: human-in-the-loop-decisions
type: multiple_select
section: build
tags: guardrails, tool-calling
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)
source: [Deep Agents: human in the loop](https://docs.langchain.com/oss/python/deepagents/human-in-the-loop)

Q: A person **approves** a paused tool call. What happens next?
A: The harness runs the call exactly as the agent wrote it
W: The harness runs the call, and approves later calls to that tool
W: The agent writes the call again, and the harness runs it
W: The agent reads the approval, and decides whether to go on
E: To approve means "yes, exactly like that", so the call runs unchanged. The approval counts only for this one call: the next one to that tool pauses again. The agent doesn't get to reconsider.
id: approve-runs-the-original-call
section: build
tags: guardrails, tool-calling
source: [Deep Agents: human in the loop](https://docs.langchain.com/oss/python/deepagents/human-in-the-loop)

Q: A person **edits** a paused tool call. Which arguments does the tool run with?
A: The person's
W: The agent's
W: Both, in two calls
W: New ones, which the agent writes after it reads the edit
E: *Arguments* are the input of a tool, such as the recipient of an email. To edit means to correct them before the tool runs, so it runs once, with the corrected ones.
id: edit-runs-with-the-persons-arguments
section: build
tags: guardrails, tool-calling
source: [Deep Agents: human in the loop](https://docs.langchain.com/oss/python/deepagents/human-in-the-loop)

Q: A person **rejects** a paused tool call. What happens next?
A: The call is skipped, and the agent is told
W: The call is skipped, and the run ends
W: The call is skipped, and the agent isn't told
W: The call runs, but the agent doesn't see its result
E: Rejecting stops this one step, not the whole run. The agent gets a message that the tool wasn't used, with the person's reason if they gave one. So it can try another way, or ask.
id: reject-skips-the-call-and-tells-the-agent
section: build
tags: guardrails, tool-calling
source: [Deep Agents: human in the loop](https://docs.langchain.com/oss/python/deepagents/human-in-the-loop)

Q: A deployed agent asks for approval on Friday, and the person answers on Monday. Why can the run still continue?
A: The deployment saved the run's progress
W: The deployment kept the model call open
W: The agent starts again from the first message
W: The agent finished the run and only held back the answer
E: At the pause, everything that the agent has done so far is stored, like a saved game. Nothing has to keep running over the weekend. When the answer comes, the agent picks up at the same point.
id: paused-run-progress-is-saved
section: deploy
tags: deployment, guardrails
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)
source: [LangChain: human in the loop](https://docs.langchain.com/oss/python/langchain/human-in-the-loop)

Q: While a tool call waits for a person's approval, the agent keeps planning its next steps.
A: False
E: The whole run stands still. Its state is saved, and nothing happens until someone answers. Only then does the agent go on, knowing whether the call was allowed, so it can't get ahead of the person.
id: agent-stops-while-awaiting-approval
section: build
tags: guardrails, tool-calling
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)
source: [LangChain: human in the loop](https://docs.langchain.com/oss/python/langchain/human-in-the-loop)

Q: In LangSmith Studio, opened by `mda dev`, you can see a tool call that waits for approval, and you can answer it.
A: True
E: *Studio* is the page where you try out your agent while you build it. When the agent pauses for approval, Studio shows the waiting tool call, and your answer there lets it go on.
id: studio-shows-and-resumes-interrupts
section: test
tags: cli, guardrails
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)
source: [Managed Agents: local development](https://docs.langchain.com/langsmith/python/managed-agents-local-development)

#### Middleware

Q: Who decides when a tool runs, and who decides when middleware runs?
A: The model decides for tools, and the developer for middleware
W: The developer decides for tools, and the model for middleware
W: The user decides for tools, and the model for middleware
W: The model decides for both, but middleware runs first
E: The model picks a tool when it thinks that one will help. Middleware is never picked: the developer decides at which point it runs, for example before every model call, and then it always does.
id: who-decides-tools-and-middleware
section: build
tags: guardrails, tool-calling
source: [LangChain: middleware](https://docs.langchain.com/oss/python/langchain/middleware/overview)
source: [LangChain: tools](https://docs.langchain.com/oss/python/langchain/tools)

Q: Which of these are hooks that middleware can use?
A: `before_agent`
A: `before_model`
A: `wrap_model_call`
A: `wrap_tool_call`
A: `after_model`
A: `after_agent`
W: `before_tool`
W: `after_summary`
W: `on_interrupt`
E: A *hook* is a moment when your own code can step in: before or after the agent's work, before or after a call to the model, or *around* a call. For tools there's only "around", so `before_tool` doesn't exist.
id: middleware-hooks
type: multiple_select
section: build
tags: harness
source: [LangChain: custom middleware](https://docs.langchain.com/oss/python/langchain/middleware/custom)

Q: Your agent's `middleware` list has a `before_model` hook. When does the hook run?
A: Before every model call
W: Before the first model call of each run
W: Before model calls that may use a tool
W: Before model calls that ask for it
E: The name says it: before the model, and that means every time it's called, often several times in one run. Nobody has to ask for it, unlike a tool. For once per run, there's `before_agent`.
id: middleware-runs-unconditionally
section: build
tags: guardrails, harness
source: [LangChain: custom middleware](https://docs.langchain.com/oss/python/langchain/middleware/custom)
source: [LangChain: middleware](https://docs.langchain.com/oss/python/langchain/middleware/overview)

Q: You write your own middleware for a managed agent. In which folder does its file belong?
A: `middleware/`
W: `tools/`
W: `hooks/`
W: `.mda/middleware/`
E: *Middleware* is code that runs around an agent's steps, for example before each call to the model. It has a folder of its own, `middleware/`. The functions in `tools/` are different: the model decides when to call them.
id: custom-middleware-folder
section: build
tags: project-structure
source: [Managed Agents: middleware](https://docs.langchain.com/langsmith/python/managed-agents-middleware)

Q: You write a middleware function that should run after each model call. How do you say so?
A: With the decorator `@after_model`
W: With the argument `when="after_model"`
W: With the file name `after_model.py`
W: With its place at the end of `middleware`
E: A *decorator* is a marker right before a function, starting with `@`. LangChain has one for each moment in an agent's work, and it decides when the function runs. The place in the list only sets the order among several.
id: middleware-decorator-sets-the-hook
section: build
tags: agent-definition
source: [LangChain: custom middleware](https://docs.langchain.com/oss/python/langchain/middleware/custom)

Q: You saved a new hook in `middleware/log_calls.py`, but it never runs. What did you most likely forget?
A: To import it in `agent.py`, and pass it in `middleware`
W: To import it in `tools/mcp.py`, and pass it in `servers`
W: To describe it in `instructions.md`, and say when to use it
W: To run `mda pull`, and restart the agent
E: Managed Agents doesn't look for middleware by itself, so saving the file isn't enough. `agent.py` has to import the hook and list it in `middleware`. Instructions don't help, because the model has no say in it.
id: custom-middleware-import-and-pass
section: build
tags: agent-definition, project-structure
source: [Managed Agents: middleware](https://docs.langchain.com/langsmith/python/managed-agents-middleware)

Q: What do you find in the module `langchain.agents.middleware`?
A: Pre-built middleware
W: The middleware of your project
W: The tools built into the harness
W: The hooks that LangSmith runs
E: LangChain comes with finished middleware for common needs, such as limits, retries, and hiding personal data. You import it from this module. The middleware that you write yourself is in your project's own `middleware/` folder.
id: langchain-middleware-module
section: build
tags: harness
source: [LangChain: prebuilt middleware](https://docs.langchain.com/oss/python/langchain/middleware/built-in)
source: [Managed Agents: middleware](https://docs.langchain.com/langsmith/python/managed-agents-middleware)

Q: What does this middleware do?
```python
ModelCallLimitMiddleware(run_limit=50)
```
A: Stops a run after 50 model calls
W: Stops a run after 50 tool calls
W: Stops a conversation after 50 runs
W: Stops a model call after 50 seconds
E: An agent can get stuck in a loop and ask the model again and again, which costs money. This is the emergency brake: after 50 model calls in one *run*, its work on one message, the agent stops.
id: model-call-limit-run-limit
section: build
tags: guardrails
source: [LangChain: prebuilt middleware](https://docs.langchain.com/oss/python/langchain/middleware/built-in)

Q: What does this middleware do?
```python
PIIMiddleware("email", strategy="redact", apply_to_input=True)
```
A: It hides email addresses in the user's messages from the model
W: It hides email addresses in the model's answers from the user
W: It blocks a user's message if it contains an email address
W: It stops the agent from sending emails without approval
E: *PII* is personally identifiable information. `apply_to_input=True` checks what the user writes before the model sees it, and `"redact"` replaces each address with `[REDACTED_EMAIL]`. For the model's answers there's `apply_to_output`, and only `"block"` would stop the message.
id: pii-middleware-redacts-input
section: build
tags: guardrails
source: [LangChain: prebuilt middleware](https://docs.langchain.com/oss/python/langchain/middleware/built-in)
source: [Managed Agents: middleware](https://docs.langchain.com/langsmith/python/managed-agents-middleware)

Q: Which two kinds of middleware can you pass to an agent?
A: Pre-built and custom
W: Managed and unmanaged
W: Local and remote
W: Input and output
E: *Middleware* is code that runs around an agent's steps. LangChain has finished pieces for common needs, such as limiting costs, and you can write your own for the rest. Both go into the same list in `agent.py`.
id: middleware-two-kinds
section: build
tags: terminology
source: [Managed Agents: middleware](https://docs.langchain.com/langsmith/python/managed-agents-middleware)

Q: Which of these are already part of the Deep Agents harness, without adding them to `middleware`?
A: `SummarizationMiddleware`
A: `FilesystemMiddleware`
W: `PIIMiddleware`
W: `ModelCallLimitMiddleware`
W: `ToolRetryMiddleware`
E: The *harness*, the software around the model, already lets an agent work with files and sums up old messages when space runs out. Hiding personal data, limits, and retries are extras, which you add if you want them.
id: harness-included-middleware
type: multiple_select
section: build
tags: defaults, harness
source: [Deep Agents: customization](https://docs.langchain.com/oss/python/deepagents/customization)

Q: Which of these jobs should you give to **middleware**?
A: Retrying a model call that failed
A: Retrying a tool call that failed
A: Redacting personal information about the user
W: Explaining how to write release notes
W: Researching a topic in a separate context window
E: Middleware suits jobs that must happen every time, without the model deciding, such as trying again or hiding personal data. A guide to release notes is a *skill*, and separate research is a job for a *subagent*.
id: retries-belong-in-middleware
type: multiple_select
section: build
tags: guardrails, tool-calling
source: [LangChain: prebuilt middleware](https://docs.langchain.com/oss/python/langchain/middleware/built-in)
source: [Managed Agents: middleware](https://docs.langchain.com/langsmith/python/managed-agents-middleware)

Q: You have to record every tool call and its result, even those that the model never mentions. What is the most reliable way?
A: Middleware around each tool call
W: A `log` tool that the model calls
W: A rule about logging in `instructions.md`
W: A skill about logging in `skills/`
E: Middleware around a tool call runs every single time, whatever the model does, so the record has no gaps. With a tool, a rule, or a skill, the model would have to remember to write things down.
id: record-tool-calls-with-middleware
section: build
tags: guardrails, tool-calling
source: [Managed Agents: middleware](https://docs.langchain.com/langsmith/python/managed-agents-middleware)
source: [LangChain: custom middleware](https://docs.langchain.com/oss/python/langchain/middleware/custom)

Q: Managed Agents runs your custom middleware hooks whether or not you write them as `async` functions.
A: False
E: An `async` function can wait, for example for the model's answer, while other work goes on. Managed Agents always runs agents in this way, so it needs `async` hooks. In your own program, ordinary ones work too.
id: custom-middleware-must-be-async
section: build
tags: agent-definition
source: [Managed Agents: middleware](https://docs.langchain.com/langsmith/python/managed-agents-middleware)

Q: On which page of the docs does LangChain list its pre-built middleware?
A: https://docs.langchain.com/oss/python/langchain/middleware/built-in
W: https://docs.langchain.com/oss/python/langchain/middleware/custom
W: https://docs.langchain.com/langsmith/python/managed-agents-tools
W: https://docs.langchain.com/oss/python/langchain/tools
E: *Built-in* is the word in the address, and it means that LangChain has written it for you. The page `custom` shows how to write your own, and the other two are about tools, which the model calls itself.
id: prebuilt-middleware-page
section: build
tags: harness
source: [LangChain: prebuilt middleware](https://docs.langchain.com/oss/python/langchain/middleware/built-in)

#### Subagents

Q: What is a **subagent**?
A: A specialized agent that the main agent hands work to
W: A second main agent that takes over the conversation
W: A skill that the main agent runs in its own sandbox
W: A tool that asks a person for a decision
E: A *subagent* is a helper: it gets a task from the main agent, works on it alone, and hands back the result. The main agent stays in charge of the conversation. A *skill* is a guide, not an agent.
id: subagent-definition
section: build
tags: terminology
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)
source: [Deep Agents: subagents](https://docs.langchain.com/oss/python/deepagents/subagents)

Q: Which of these can a subagent have of its own, separate from the main agent's?
A: A system prompt
A: A context window
A: A model
A: A set of tools
W: A sandbox
W: A `.env` file
E: A subagent can have its own prompt, model, and tools. It always has its own *context window*, the space for what it reads. But it works in the main agent's sandbox, and the project has only one `.env`.
id: what-a-subagent-has-of-its-own
type: multiple_select
section: build
tags: agent-definition, context-engineering
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)
source: [Deep Agents: subagents](https://docs.langchain.com/oss/python/deepagents/subagents)

Q: What are benefits of subagents?
A: The main agent gets a subagent's result without every step it took to get there
A: A subagent can have a focused prompt, and the model and tools that suit its job
A: Some subagents can run while the main agent keeps talking to the user
W: A subagent remembers its earlier tasks, and gets faster each time it is called
W: A subagent sees the whole conversation, and needs no description of its task
W: A subagent skips human approval, and its tools run without a pause
E: A subagent does the detailed work elsewhere and hands back only the result, so the main agent keeps its overview. *Async* ones even work in the background. But a subagent forgets earlier tasks, and the rules on approval still count.
id: subagent-benefits
type: multiple_select
section: build
tags: context-engineering
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)
source: [Deep Agents: subagents](https://docs.langchain.com/oss/python/deepagents/subagents)

Q: The main agent needs a subagent's answer before it can go on. Which built-in tool does it call?
A: `task`
W: `start_async_task`
W: `delegate`
W: `run_subagent`
E: With `task`, the main agent hands over a job and waits for the result. `start_async_task` is for work in the background: the main agent goes on at once, and the result comes later. The other two don't exist.
id: task-tool-calls-a-subagent
section: build
tags: harness, tool-calling
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: A main agent has five subagents. What does it use to choose one for a task?
A: Their descriptions
W: Their system prompts
W: Their lists of tools
W: Their order in `subagents`
E: The `description` says what a subagent is good at, so the main agent can compare it with the task. The system prompt and the tools are for the subagent itself, and the order in the list means nothing.
id: subagent-chosen-by-description
section: build
tags: agent-definition, context-engineering
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)
source: [Deep Agents: subagents](https://docs.langchain.com/oss/python/deepagents/subagents)

Q: From the main agent's point of view, handing work to a subagent is a tool call like any other.
A: True
E: The main agent calls a tool named `task`, says which subagent should do what, and gets a result back. It doesn't see that a whole agent was at work in between, with steps and tools of its own.
id: subagents-look-like-a-tool
section: build
tags: tool-calling
source: [Deep Agents: subagents](https://docs.langchain.com/oss/python/deepagents/subagents)
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: By default, what does a subagent know about the main agent's conversation with the user?
A: Only what the main agent writes in the task
W: Only what the user wrote last
W: Everything up to the start of the task
W: A summary that the harness writes
E: A subagent starts with a blank page and the task that the main agent wrote. It can't look up what the user said, not even the last message. So whatever matters has to be in the task.
id: subagent-does-not-see-conversation
section: build
tags: context-engineering, defaults
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: While a subagent works on a `task`, it can ask the main agent a question and wait for the answer.
A: False
E: With `task`, there's one order and one result, and nothing in between. So the main agent has to put everything into the task. If something is missing, the subagent can only say so in its result.
id: subagent-cannot-ask-during-a-task
section: build
tags: context-engineering
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)
source: [Deep Agents: overview](https://docs.langchain.com/oss/python/deepagents/overview)

Q: A subagent can open a file that the main agent saved in its sandbox.
A: True
E: A *sandbox* is an isolated computer for the agent, and its subagents work on the same one. So the main agent can save a file and name it in the task. What they don't share is the conversation.
id: subagents-share-the-filesystem
section: build
tags: context-engineering
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: The main agent has the custom tools `search_web` and `send_email`. A subagent sets `tools=[run_sql]`. Which of the three can the subagent call?
A: Only `run_sql`
W: `run_sql`, `search_web`, and `send_email`
W: Only `search_web` and `send_email`
W: None, because the main agent doesn't have `run_sql`
E: Without a `tools` setting, a subagent gets the main agent's tools. With one, your list replaces them instead of adding to them. That's useful: a subagent for the database can't send an email by mistake.
id: subagent-tools-replace-inherited-tools
section: build
tags: agent-definition, tool-calling
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)
source: [Deep Agents: subagents](https://docs.langchain.com/oss/python/deepagents/subagents)

Q: A main agent using synchronous subagents is limited to running one subagent at a time.
A: False
E: *Synchronous* only means that the main agent waits for the results. It can still hand out several tasks at once, and then those subagents work at the same time. It goes on when all of them are done.
id: main-agent-runs-subagents-in-parallel
section: build
tags: tool-calling
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: How do you declare a subagent for a managed agent?
A: As a dictionary in the `subagents` list in `agent.py`
W: As a Python file in the `subagents/` folder
W: As a `SUBAGENT.md` file in the `skills/` folder
W: As a server in the `servers` of `tools/mcp.py`
E: Subagents belong to the agent's definition, so you list them in `agent.py`, each with its name and description. Managed Agents has no folder for them. `skills/` is for written guides, and `tools/mcp.py` for servers with tools.
id: declare-subagents-in-agent-py
section: build
tags: agent-definition, project-structure
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: Which of these fields does the definition of a custom subagent always need?
A: `name`
A: `description`
W: `model`
W: `tools`
W: `skills`
E: The main agent picks a subagent by its `description` and calls it by its `name`, so it can't do without them. Leave out the model or the tools, and it uses the main agent's. Skills are optional.
id: subagent-required-fields
type: multiple_select
section: build
tags: agent-definition, defaults
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: Which of these are good practice when you declare subagents?
A: Tell it exactly what to return to the main agent
A: Use one subagent for many similar tasks, such as one `researcher` for five competitors
A: Match its model to its job
W: Give it all of the main agent's tools, so that it never lacks one
W: Keep its description broad, so that it is chosen more often
W: Tell it to return each step it took, so that nothing is lost
E: The main agent has to read whatever comes back, so ask for the result, not for each step. One `researcher` can do many similar tasks. The right model, few tools, and a precise description make a subagent good at them.
id: subagent-good-practices
type: multiple_select
section: build
tags: agent-definition, context-engineering
source: [Deep Agents: subagents](https://docs.langchain.com/oss/python/deepagents/subagents)
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: The main agent calls its `researcher` subagent twice with `task`. What does the second call know about the first?
A: Nothing, unless the new task or a file tells it
W: Everything, because both calls use the same subagent
W: The final answer of the first, but not its steps
W: A summary of the first, written by the harness
E: With `task`, a subagent starts from zero each time and keeps nothing afterwards. If the second job builds on the first, the main agent has to say so in the task, or name a file with the results.
id: each-subagent-task-starts-fresh
section: build
tags: context-engineering, defaults
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)
source: [Deep Agents: overview](https://docs.langchain.com/oss/python/deepagents/overview)

Q: How do a main agent and a subagent that it calls with `task` pass information to each other?
A: Through the task description that the main agent writes
A: Through files in the filesystem they share
A: Through the result that the subagent returns
W: Through messages while the subagent works
W: Through a conversation history that they share
E: It works like a written order: the main agent describes the job, and the subagent does it alone and hands back a result. Both can open the same files. They can't talk in between, and the conversation isn't shared.
id: how-main-agent-and-subagent-communicate
type: multiple_select
section: build
tags: context-engineering
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: What happens when an agent calls `task` three times in one turn?
A: Three subagents work in parallel
W: Three subagents work one after another
W: One subagent gets all three tasks
W: One subagent works, and the other calls fail
E: Each `task` call starts a subagent of its own, with its own space to work in. They all work at the same time, and the main agent gets the three results together before it goes on.
id: several-task-calls-in-one-turn
section: build
tags: tool-calling
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: A subagent's answers are too long, and in the wrong format. Where do you tell it what to return?
A: In its `system_prompt`
W: In its `description`
W: In the main agent's `instructions.md`
W: In the main agent's `response_format`
E: The `system_prompt` holds the subagent's own instructions, so the length and format of its answers belong there. The `description` only helps the main agent to choose it, and the subagent never sees `instructions.md`.
id: subagent-output-set-in-system-prompt
section: build
tags: agent-definition, instructions
source: [Deep Agents: subagents](https://docs.langchain.com/oss/python/deepagents/subagents)

Q: An agent wants to hand off a task, but none of its custom subagents fit the description. What can it use instead?
A: The built-in `general-purpose` subagent
W: The custom subagent that comes first in the list
W: A subagent that it adds to `agent.py` during the run
W: A second copy of itself with the same conversation
E: Every agent has this helper built in, with the same model, tools, and skills as the main agent. It can take on any task that's described well. It isn't a full copy, though, because it doesn't see the conversation.
id: general-purpose-subagent-fallback
section: build
tags: defaults, harness
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: When the main agent calls the built-in `general-purpose` subagent with `task`, it keeps working while the subagent runs in the background.
A: False
E: With `task`, the main agent always waits for the result, whichever subagent it calls. To go on working in the meantime, it has to start the subagent with `start_async_task` instead.
id: general-purpose-with-task-is-synchronous
section: build
tags: defaults, harness
source: [Deep Agents: subagents](https://docs.langchain.com/oss/python/deepagents/subagents)
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: A custom subagent sets none of these itself. Which of them does it get from the main agent?
A: `model`
A: `tools`
A: `interrupt_on`
A: `permissions`
W: `instructions.md`
W: Skills
W: Middleware
W: Memory
E: Without settings of its own, a subagent uses the main agent's model, tools, approval rules (`interrupt_on`), and file access (`permissions`). But it's a different agent, so the main agent's instructions, skills, middleware, and memory don't carry over.
id: subagent-inherited-settings
type: multiple_select
section: build
tags: agent-definition, defaults
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: You want a custom subagent to have all of the main agent's skills. What do you add to its definition?
A: `"skills": ["/skills/"]`
W: `"skills": True`
W: `"skills": "inherit"`
W: Nothing, because it inherits them
E: A *skill* is a written guide for one kind of task. A custom subagent gets only the skills that you list, and `/skills/` is the folder with all of the main agent's. Only the built-in `general-purpose` subagent inherits them.
id: give-a-subagent-all-skills
section: build
tags: agent-definition, defaults, skills
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: A custom subagent runs in the default mode. When does it see your `instructions.md`?
A: Never
W: On every model call
W: Only on its first model call
W: Only if it has no `system_prompt`
E: `instructions.md` is for the main agent. A custom subagent has its own instructions, the `system_prompt` in its definition, and sees only those. A rule for both has to be written in both places.
id: subagent-does-not-see-instructions
section: build
tags: context-engineering, defaults, instructions
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: Which of these are true of an **async** subagent, but not of a regular one?
A: The main agent keeps working while it runs
A: It runs on its own thread
A: The main agent can send it new instructions while it works
W: It has its own context window
W: It can use a different model than the main agent
W: It works in the main agent's sandbox
E: A *subagent* is a helper agent. The main agent waits for a regular one, while an *async* one works in the background on its own *thread*, a separate conversation, and can get new instructions there. The rest goes for both.
id: async-compared-with-regular-subagent
type: multiple_select
section: build
tags: context-engineering, deployment
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: While the main agent waits for a regular subagent, it can't answer new messages from the user.
A: True
E: With a regular subagent, the main agent stands still until it has the result. A new message isn't lost, but the agent reads it only afterwards. An *async* subagent works in the background, so the chat can go on.
id: no-chat-while-waiting-for-subagent
section: build
tags: context-engineering
source: [Managed Agents: channels](https://docs.langchain.com/langsmith/python/managed-agents-channels)
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: What do you add to a subagent's definition to make it run in the background?
A: `"async": True`
W: `"background": True`
W: `"mode": "async"`
W: `"update_strategy": "async"`
E: *Async* means that the main agent doesn't wait for the result. This one field is enough. `mode` decides whether the subagent sees the conversation, and `update_strategy` what happens to new instructions while it's working.
id: async-subagent-field
section: build
tags: agent-definition
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: Where does an async subagent run?
A: On a thread of its own
W: On the main agent's thread
W: On a deployment of its own
W: Inside the main agent's graph
E: A *thread* is a conversation with its own history. The async subagent gets one for itself, so the main agent can go on talking to the user in its own. Both still belong to the same deployment.
id: async-subagent-has-own-thread
section: deploy
tags: deployment
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: Managed Agents builds each async subagent in your project as a separate...
A: graph
W: deployment
W: revision
W: sandbox
E: A *graph* is what an agent becomes when it's built: a program that a server can start. Each async subagent gets its own, next to the main agent's. They share the *deployment*, your project on the server, and the sandbox.
id: async-subagent-has-own-graph
section: deploy
tags: deployment, terminology
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: When does Managed Agents find out which async subagents your project declares?
A: At build time
W: At run time
W: On the first deploy only
W: On each new thread
E: In the *build*, `mda` turns your project into something that a server can run. Each async subagent becomes a program of its own there, so `mda` must know them all by then. It finds them by reading your code.
id: async-subagents-found-at-build-time
section: deploy
tags: deployment
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: Your `agent.py` creates its async subagents with this expression. What happens to them?
```python
subagents=[
    {
        "name": f"{topic}-researcher",
        "description": f"Researches {topic}.",
        "async": True,
    }
    for topic in topics
]
```
A: They get no graph, so they can't start
W: They get one graph, which they all share
W: They work, but as regular subagents
W: They work, because the build runs the loop
E: `mda` finds async subagents by reading `agent.py`, without running it. This loop only makes the names once it runs, so there's nothing to find yet. Write each subagent out, with a fixed `name`.
id: async-subagents-from-a-loop-get-no-graph
section: deploy
tags: agent-definition, deployment
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: Which of these tools does a deployed managed agent get for working with async subagents?
A: `start_async_task`
A: `check_async_task`
A: `update_async_task`
A: `cancel_async_task`
A: `list_async_tasks`
W: `wait_async_task`
W: `pause_async_task`
E: With these five, the main agent can start work in the background, check on it, change it, cancel it, and list it. There's none for waiting, because the result comes by itself, and none for pausing.
id: async-task-tools
type: multiple_select
section: build
tags: harness, tool-calling
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: Your agent declares async subagents. What does `mda evals` do with them?
A: It runs them on a local Agent Server
W: It fails, because it has no Agent Server
W: It skips them, and grades the main agent only
W: It runs them as regular subagents
E: `mda evals` tests your agent on sample tasks. Async subagents need an *Agent Server*, the software that runs agents, so the test starts one on your own computer. That way, they work as they do online.
id: mda-evals-runs-async-subagents
section: test
tags: cli
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: An async subagent finishes while the main agent is busy with a run. When does the main agent get the result?
A: Before its next model call in that run
W: At once, which stops its current model call
W: In a new run, after the current run ends
W: Only when it calls `check_async_task`
E: The result is slipped in between two steps, right before the model is called again. So nothing gets interrupted, and the agent can use the result in the same run, without having to ask for it.
id: async-result-while-main-agent-is-busy
section: build
tags: context-engineering, defaults
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: An async subagent finishes while the main agent is idle. What happens by default?
A: The result wakes the main agent with a new run
W: The result waits until the user writes again
W: The result goes to the user, and not to the main agent
W: The result is dropped, because no run is active
E: *Idle* means that the main agent has finished and does nothing. The subagent then wakes it up with a new *run*, a new piece of work, so that the agent can act on the result without being asked.
id: async-result-while-main-agent-is-idle
section: build
tags: defaults, deployment
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: The main agent's run is paused for a person's approval when an async subagent finishes. When does the main agent get the result?
A: After the person has answered
W: At once, which cancels the approval request
W: At once, which approves the tool call
W: Not at all, because the run is paused
E: An agent gets such results right before the next call to its model. While it waits for a person, it makes no calls, so the result waits too. The open question isn't touched until somebody answers it.
id: async-result-during-approval
section: build
tags: guardrails
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: A subagent can pause and wait for a person to approve one of its tool calls.
A: True
E: Safety rules don't end when work is handed on. A subagent follows the main agent's `interrupt_on`, the list of tools that need a person's yes, unless it has its own. Then it pauses until someone answers.
id: subagents-can-ask-for-approval
section: build
tags: guardrails, tool-calling
source: [Deep Agents: human in the loop](https://docs.langchain.com/oss/python/deepagents/human-in-the-loop)
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: What changes when you set `"mode": "fork"` on an async subagent?
A: It starts with a copy of the main agent's conversation
W: It starts with a copy of the main agent's sandbox
W: It starts in a copy of the main agent's deployment
W: It starts twice, and the main agent picks the better answer
E: To *fork* is to split off. By default, a subagent knows only the task it was given. With `"fork"`, it also gets a copy of the conversation up to then. The sandbox isn't copied: they share it anyway.
id: async-subagent-fork-mode
section: build
tags: agent-definition, context-engineering
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: An async subagent has `"update_strategy": "enqueue"`. The main agent sends it new instructions while it is working. What happens to them?
A: They wait until its current run ends
W: They interrupt its current run
W: They start a second subagent
W: They are ignored until it is idle, then lost
E: To *enqueue* is to put something in a waiting line. The subagent first finishes what it's doing, and then starts on the new instructions. By default, they would interrupt its work instead.
id: async-subagent-enqueue-updates
section: build
tags: agent-definition
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: An async subagent has `"notify_parent": False`, and finishes its work. Which of these can still happen?
A: The main agent gets the result if it is busy with a run
A: The main agent gets the result by calling `check_async_task`
A: Agent Server calls the subagent's `webhook`
W: The result wakes the main agent if it is idle
W: The result is sent to the user as a message
E: `notify_parent` only decides whether a finished subagent may *wake* a main agent that's idle. One that's already working gets the result anyway, and it can always ask. The `webhook`, a web address to call, doesn't depend on it.
id: async-subagent-notify-parent-false
type: multiple_select
section: build
tags: agent-definition, deployment
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: What do you put in the `webhook` field of an async subagent?
A: A URL that Agent Server calls when the subagent finishes a run
W: A URL that the subagent calls to ask for new instructions
W: A URL that the main agent calls to start the subagent
W: A URL that the user opens to follow the subagent's work
E: A *webhook* is a web address that gets called when something happens, like a doorbell. *Agent Server*, the software that runs the agent, rings it when the subagent is done, so your own app can deliver the result.
id: async-subagent-webhook
section: deploy
tags: agent-definition, deployment
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: You declare an async subagent in your own project. Which `graph_id` do you give it?
A: None, because Managed Agents sets it
W: The `name` of the subagent
W: The `name` of the main agent
W: The ID of the main agent's thread
E: The `graph_id` says which agent on the server to start. For a subagent in your own project, Managed Agents builds that agent, so it also sets the ID. You only need one to reach an agent somewhere else.
id: async-subagent-graph-id-is-managed
section: deploy
tags: agent-definition, deployment
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: When should a subagent's definition have a `url`?
A: When it runs on another deployment
W: When it runs in the background
W: When it uses a remote MCP server
W: When it reports to a webhook
E: A *deployment* is a project that runs on a server. A subagent in your own project needs no address, because Managed Agents knows where it is. You give a `url` for one that runs elsewhere, such as another team's.
id: subagent-url-means-another-deployment
section: deploy
tags: agent-definition, deployment
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)
source: [Deep Agents: async subagents](https://docs.langchain.com/oss/python/deepagents/async-subagents)

Q: Managed Agents connects your **async** subagents by itself. Which fields should you therefore leave out of their definitions?
A: `headers`
A: `url`
A: `graph_id`
A: `runnable`
W: `webhook`
W: `mode`
W: `update_strategy`
W: `notify_parent`
E: These four say which program the subagent is and how to reach it. Managed Agents builds and connects it, so it knows that already. The others are about how the subagent behaves, and that's your choice.
id: async-subagent-fields-to-leave-out
type: multiple_select
section: deploy
tags: agent-definition, deployment
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: You compiled your own LangGraph graph. Can you turn it into an async subagent by passing it as `runnable`?
A: No, because Managed Agents builds the graph of an async subagent
W: No, because only the main agent can be a LangGraph graph
W: Yes, if you also set its `graph_id`
W: Yes, if you also set `"mode": "fork"`
E: A `runnable` is a finished agent that you built yourself with LangGraph. A regular subagent can be one. An async subagent is built by Managed Agents from your definition, so you can't hand it a finished one.
id: async-subagent-runnable-is-managed
section: deploy
tags: agent-definition, deployment
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)
source: [Deep Agents: subagents](https://docs.langchain.com/oss/python/deepagents/subagents)

## Running the Agent

### LangSmith Agent Server

Q: Which three traits does the LangChain Academy course give an **always-on agent**?
A: Remote
A: Long-running
A: Multiplayer
W: Stateless
W: Multimodal
W: Self-hosted
E: *Remote*: it runs on a server, not on your laptop. *Long-running*: it can work for hours or days. *Multiplayer*: several people can use it together. *Stateless* would mean that it remembers nothing, which doesn't fit long work.
id: always-on-agent-traits
type: multiple_select
section: deploy
tags: deployment, terminology
source: [LangChain Academy: Building and Deploying Managed Agents](https://academy.langchain.com/courses/managed-agents)
source: [LangChain blog: building persistent agents](https://www.langchain.com/blog/building-persistent-agents)

Q: What kind of agents is LangSmith **Agent Server** built for?
A: Always-on agents, which work remotely for many users
W: On-device agents, which run on each user's own computer
W: In-browser agents, which run in each user's open tab
W: Embedded agents, which run inside your app's own code
E: A *server* is a computer that's always on and that many people can reach. An agent needs that if it works for a whole team, day and night. On somebody's laptop, it would stop when the lid closes.
id: agent-server-is-for-always-on-agents
section: deploy
tags: deployment, terminology
source: [LangChain blog: building persistent agents](https://www.langchain.com/blog/building-persistent-agents)
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)

Q: Which layer of a managed agent does LangSmith **Agent Server** provide?
A: The infrastructure that the agent runs on
W: The harness that manages the agent's context
W: The business logic that defines the agent's job
W: The model that decides the agent's next step
E: *Infrastructure* is what keeps an agent running: servers, storage, a queue for messages. Agent Server provides it. The *harness* is the software that steers the model, and your project defines the agent's job.
id: agent-server-is-the-infrastructure-layer
section: deploy
tags: deployment, terminology
source: [Managed Agents: overview](https://docs.langchain.com/langsmith/python/managed-agents-overview)
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)

Q: `mda dev` starts an Agent Server on your own machine.
A: True
E: *Agent Server* is the software that runs your agent. `mda dev` starts one on your own computer, so the agent behaves there much as it will online, and you can try it out before you deploy it.
id: mda-dev-starts-a-local-agent-server
section: test
tags: cli, deployment
source: [Managed Agents: local development](https://docs.langchain.com/langsmith/python/managed-agents-local-development)

Q: With `mda dev`, runs on your own machine are as durable as runs on a deployment.
A: False
E: On your own computer, Agent Server keeps its data in memory and in a local folder instead of a real database. That's fine for trying things out. A deployment saves everything in PostgreSQL, so work survives a crash.
id: mda-dev-runs-are-less-durable
section: test
tags: cli, deployment
source: [Agent Server: local development](https://docs.langchain.com/langsmith/local-dev-testing)
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)

Q: What is a **thread** in Agent Server?
A: A conversation that keeps its state between messages
W: One turn of the agent, from a user's message to the answer
W: A saved snapshot of the agent's state after a step
W: One of the tasks that a worker runs in parallel
E: Think of a chat: when you write again tomorrow, the agent still knows what was said. That's the *thread*. One turn in it is a *run*, and the saved progress after a step is a *checkpoint*.
id: thread-definition
section: deploy
tags: deployment, terminology
source: [Agent Server: threads](https://docs.langchain.com/langsmith/use-threads)

Q: What is a **run** in Agent Server?
A: One turn of the agent, such as answering a message
W: One whole conversation between a user and the agent
W: One step of the agent, such as a single model call
W: One deployed version of the agent's code
E: You write, the agent works and answers: that's one run, and it can take many steps. The whole conversation is a *thread*, and it holds many runs. A deployed version of the code is a *revision*.
id: run-definition
section: deploy
tags: deployment, terminology
source: [Agent Server: runs](https://docs.langchain.com/langsmith/runs)
source: [Agent Server: threads](https://docs.langchain.com/langsmith/use-threads)

Q: One run can hold many threads.
A: False
E: It's the other way round. A *thread* is a whole conversation, and a *run* is one piece of work in it, such as answering one message. So one thread can hold many runs.
id: a-thread-holds-many-runs
section: deploy
tags: deployment, terminology
source: [Agent Server: threads](https://docs.langchain.com/langsmith/use-threads)
source: [Agent Server: runs](https://docs.langchain.com/langsmith/runs)

Q: Which of these have their own endpoints in Agent Server's API?
A: Threads
A: Runs
A: Schedules
A: MCP
W: Skills
W: Middleware
W: Instructions
E: An *endpoint* is a web address where programs can ask for something. Agent Server offers them for what it runs: threads, runs, schedules, and *MCP*, a door for other AI apps. Skills, middleware, and instructions are inside the agent.
id: agent-server-api-endpoints
type: multiple_select
section: deploy
tags: deployment
source: [Agent Server: API reference](https://docs.langchain.com/langsmith/server-api-ref)
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: Before apps, MCP clients, and other agents can talk to your deployed agent, you have to write an endpoint for each of them.
A: False
E: An *endpoint* is a web address where programs can reach your agent. Each deployed agent gets them ready-made: an API for apps, one for *MCP*, the common plug for AI tools, and one for other agents.
id: agent-server-comes-with-its-endpoints
section: deploy
tags: deployment
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)
source: [Managed Agents: MCP endpoint](https://docs.langchain.com/langsmith/python/managed-agents-mcp-endpoint)

Q: A user sends a message to a deployed managed agent. What receives it first?
A: An API server
W: A queue worker
W: The agent's harness
W: The agent's model
E: An *API server* is like a front desk: it takes in the message and puts the work in a line. A *worker* picks it up and starts the agent, with its harness and its model.
id: message-reaches-an-api-server-first
section: deploy
tags: deployment
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)

Q: A Slack message reaches your managed agent. What decides which thread it belongs to?
A: The runtime, by the Slack conversation it came from
W: The model, by comparing it with the earlier messages
W: The harness, by searching the agent's memory for it
W: The user, by picking the thread from a list in Slack
E: A *thread* is one conversation, with its own history. The *runtime*, the software that runs the agent, sees which Slack conversation a message comes from and picks the thread that belongs to it. The model isn't asked.
id: runtime-maps-messages-to-threads
section: deploy
tags: deployment
source: [Managed Agents: channels](https://docs.langchain.com/langsmith/python/managed-agents-channels)
source: [Managed Agents: Slack](https://docs.langchain.com/langsmith/python/managed-agents-channels-slack)

Q: What does a **worker** do in Agent Server?
A: It picks up a run from the queue, and executes the agent
W: It receives a user's message, and adds a run to the queue
W: It takes over a task that the main agent hands off
W: It checks each tool call before the tool runs
E: Agent Server splits the work. *API servers* take in requests and put them in a line, the *queue*. *Workers* take one after another from it and run the agent. A helper that the main agent calls is a *subagent*.
id: agent-server-worker-definition
section: deploy
tags: deployment, terminology
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)

Q: By default, a run on Agent Server stops when the user closes the browser tab.
A: False
E: The agent works on a server, not in your browser. The tab only shows what it's doing. If you close it, the run goes on, and you can look at the result later, even on another device.
id: closing-the-tab-does-not-stop-a-run
section: deploy
tags: defaults, deployment
source: [Agent Server: cancel a run](https://docs.langchain.com/langsmith/cancel-run)
source: [LangChain blog: building persistent agents](https://www.langchain.com/blog/building-persistent-agents)

Q: What is a **checkpoint**?
A: A snapshot of a run's state, saved after a step
W: A version of the agent that you can roll back to
W: A point where the agent waits for approval
W: A test that the agent must pass before a deploy
E: It's like saving a game after each level. If something breaks, the run goes on from the last save instead of starting over. A version of the agent's code is a *revision*, and a pause for approval is an *interrupt*.
id: checkpoint-definition
section: deploy
tags: deployment, terminology
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)
source: [LangGraph: checkpointers](https://docs.langchain.com/oss/python/langgraph/checkpointers)

Q: An app can show a managed agent's answer token by token, while the model is still writing it.
A: True
E: A model writes its answer piece by piece, in *tokens*, which are parts of words. Agent Server passes on each piece at once, which is called *streaming*. So the user can start reading right away.
id: agent-server-streams-tokens
section: deploy
tags: deployment
source: [Agent Server: streaming](https://docs.langchain.com/langsmith/streaming)
source: [Managed Agents: overview](https://docs.langchain.com/langsmith/python/managed-agents-overview)

Q: How many workers can a **Dedicated** deployment run at once?
A: As many as the load needs, up to a limit
W: As many as you set in `agent.py`
W: One, which takes every run in turn
W: One for each thread, as long as it exists
E: *Workers* are the programs that run the agent. A *Dedicated* deployment, the kind that's always on, adds workers when many runs are waiting and removes them later, up to a maximum. You don't set the number yourself.
id: dedicated-deployment-scales-its-workers
section: deploy
tags: deployment
source: [Agent Server: cloud features](https://docs.langchain.com/langsmith/cloud-platform-features)

Q: When the load on a Dedicated deployment drops, Agent Server removes workers that it no longer needs.
A: True
E: *Workers* are the programs that do the agent's work, and each one costs money while it's on. When there's less to do for a while, Agent Server removes some. When it gets busy, it adds new ones.
id: agent-server-removes-idle-workers
section: deploy
tags: deployment
source: [Agent Server: cloud features](https://docs.langchain.com/langsmith/cloud-platform-features)

Q: What does it mean that a run on Agent Server is **durable**?
A: If its worker stops, another one continues from the last checkpoint
W: If its worker stops, another one starts again from the user's message
W: If its worker stops, the run waits until that worker is back
W: If its worker stops, the user gets the part that is done
E: *Durable* means that it lasts. After each step, the run's progress is saved as a *checkpoint*. If the *worker*, the program that runs it, crashes, another one goes on from there, and finished steps aren't repeated.
id: durable-run-definition
section: deploy
tags: deployment, terminology
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)
source: [Deep Agents: going to production](https://docs.langchain.com/oss/python/deepagents/going-to-production)

Q: You run `mda deploy` while your agent is in the middle of a run. What happens to that run?
A: It finishes, or goes on later from its last checkpoint
W: It loses its progress, and starts over on the new version
W: It is cancelled, and the user has to write again
W: It goes on, and the new version waits until it ends
E: The old version gets some time to finish what it's doing. The progress of a longer run is saved after each step as a *checkpoint*, and the new version goes on from there. So hardly any work is lost.
id: deploy-during-an-active-run
section: deploy
tags: cli, deployment
source: [Agent Server: revisions](https://docs.langchain.com/langsmith/agent-server-revisions)

Q: Your agent is working on one user's message when another user writes on the same thread. What does Agent Server do by default?
A: It queues the new message, and runs it after the current run
W: It rejects the new message, and the user has to send it again
W: It stops the current run, and starts with the new message
W: It runs the new message at once, next to the current run
E: A thread can do only one piece of work at a time, so the second message waits in line. Rejecting it, or stopping the first, are options that you can set.
id: agent-server-queues-messages-by-default
section: deploy
tags: defaults, deployment
source: [Agent Server: double texting](https://docs.langchain.com/langsmith/double-texting)
source: [Managed Agents: channels](https://docs.langchain.com/langsmith/python/managed-agents-channels)

Q: A run that waits three days for a person's approval uses more compute than one that waits a minute.
A: False
E: *Compute* is a computer's work, and it costs money. While a run waits for a person, nothing is running: its progress lies in a database. So a minute and three days come to the same.
id: waiting-for-approval-uses-no-compute
section: deploy
tags: deployment, guardrails
source: [LangChain blog: building persistent agents](https://www.langchain.com/blog/building-persistent-agents)
source: [LangChain blog: the runtime behind Deep Agents](https://www.langchain.com/blog/runtime-behind-production-deep-agents)

Q: A run pauses for a person's approval. What happens to its worker?
A: It becomes free, and can take another run
W: It waits with the run, so that it can go on right away
W: It hands the run to another worker, which waits instead
W: It goes on with the steps that need no approval
E: A *worker* is a program that runs agents. When a run has to wait for a person, its progress is saved and the worker takes another job. Once the answer comes, any free worker can go on from there.
id: approval-pause-frees-the-worker
section: deploy
tags: deployment, guardrails
source: [LangChain blog: the runtime behind Deep Agents](https://www.langchain.com/blog/runtime-behind-production-deep-agents)
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)

Q: All the managed agents that you deploy with `mda deploy` share one Agent Server.
A: False
E: Each project that you deploy gets a server of its own, with its own address. Deploy the same project again, and that server gets the new version, a *revision*. So agents don't get in each other's way.
id: each-deployment-has-its-own-agent-server
section: deploy
tags: cli, deployment
source: [Managed Agents: deploy an agent](https://docs.langchain.com/langsmith/python/managed-agents-deploy)
source: [Agent Server: revisions](https://docs.langchain.com/langsmith/agent-server-revisions)

Q: By default, Agent Server saves only one checkpoint for each run, when the run ends.
A: False
E: A *checkpoint* is a saved copy of a run's progress. By default there's one after each step, so a crash costs only the step that was under way. Saving only at the end is possible, but less safe.
id: run-saves-a-checkpoint-after-each-step
section: deploy
tags: defaults, deployment
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)

Q: Which database holds Agent Server's threads, runs, checkpoints, and task queue by default?
A: PostgreSQL
W: Redis
W: MongoDB
W: SQLite
E: *PostgreSQL* is a widely used database, and Agent Server keeps whatever must not get lost there. Redis only passes short signals. MongoDB can take over one part, the checkpoints, but only if you set it up.
id: agent-server-stores-data-in-postgres
section: deploy
tags: defaults, deployment
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)
source: [Agent Server: host it yourself](https://docs.langchain.com/langsmith/deploy-standalone-server)

Q: What does Agent Server use Redis for?
A: Passing signals between its API servers and its workers
W: Storing the threads, runs, and checkpoints of its agents
W: Keeping what an agent remembers from one thread to the next
W: Holding the files that an agent writes while it works
E: *Redis* is a very fast place for short-lived data. Agent Server uses it like a doorbell: "there's a new run", "stop this one". Whatever has to last, such as threads, memories, and files, is kept elsewhere.
id: agent-server-signals-through-redis
section: deploy
tags: deployment
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)
source: [LangSmith: data plane](https://docs.langchain.com/langsmith/data-plane)

Q: On a Dedicated deployment, Agent Server can add workers without adding API servers.
A: True
E: *API servers* take in requests, and *workers* run the agent. They're separate programs, so Agent Server can add more of just the kind that's short. If long jobs pile up, it adds workers.
id: api-servers-and-workers-scale-separately
section: deploy
tags: deployment
source: [Agent Server: cloud features](https://docs.langchain.com/langsmith/cloud-platform-features)
source: [Agent Server: overview](https://docs.langchain.com/langsmith/agent-server)

Q: A deploy ends every run in progress, so you should wait for them before you run `mda deploy`.
A: False
E: A deploy doesn't cut runs off. They get time to finish on the old version, three minutes by default, and longer ones go on from their last saved step. So you don't have to wait.
id: deploy-without-waiting-for-runs
section: deploy
tags: cli, deployment
source: [Agent Server: revisions](https://docs.langchain.com/langsmith/agent-server-revisions)

Q: Which of these are supported ways to host Agent Server?
A: On LangSmith's cloud
A: In your own cloud account, operated by LangChain
A: In your own Kubernetes cluster
A: As a standalone Docker container
W: As an AWS Lambda function
W: Inside your agent's sandbox
W: On your model provider's servers
E: LangChain can run it for you, on its cloud or in yours, or you run it yourself with Kubernetes or Docker. It has to be on all the time, so AWS Lambda, which runs code only for moments, doesn't fit.
id: ways-to-host-agent-server
type: multiple_select
section: deploy
tags: deployment
source: [LangSmith: deploy agents](https://docs.langchain.com/langsmith/deploy-overview)
source: [LangSmith: bring your own cloud](https://docs.langchain.com/langsmith/byoc)
source: [Agent Server: host it yourself](https://docs.langchain.com/langsmith/deploy-standalone-server)

### Sandboxes

Q: To use a sandbox, you have to define a separate custom tool for each task that the agent should perform.
A: False
E: A *sandbox* is an isolated computer for the agent. There it can write its own scripts and run them, so it can do many tasks that nobody built a tool for.
id: sandbox-needs-no-tool-per-task
section: build
tags: tool-calling
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [Deep Agents: sandboxes](https://docs.langchain.com/oss/python/deepagents/sandboxes)

Q: What is a **sandbox**?
A: An isolated computer that your agent can use
W: A test copy of your agent that users can't see
W: A long-term memory that all threads can read
W: A list of the commands that your agent may run
E: In a *sandbox*, the agent can create files and run code without touching your own servers. It isn't a place for trying out the agent: a live agent uses it for its everyday work.
id: sandbox-definition
section: build
tags: terminology
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [LangSmith: sandboxes](https://docs.langchain.com/langsmith/sandboxes)

Q: Which of these does every sandbox come with?
A: A filesystem where the agent can create and edit files
A: A shell where the agent can run commands
W: A model that decides what the agent does next
W: A database that holds the agent's long-term memory
W: A chat window where users can talk to the agent
E: A sandbox is an isolated computer for the agent. Like any computer, it has a *filesystem*, where files are kept, and a *shell*, which runs commands. The model, the memory, and the chat are outside it.
id: what-every-sandbox-has
type: multiple_select
section: build
tags: terminology
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [Deep Agents: sandboxes](https://docs.langchain.com/oss/python/deepagents/sandboxes)

Q: Code that runs in a sandbox can't read or change the files on your own servers.
A: True
E: A *sandbox* is a computer of its own, separate from yours. If the agent runs bad code there, your files, your keys, and your other programs are out of reach.
id: sandbox-protects-your-servers
section: build
tags: guardrails
source: [Deep Agents: sandboxes](https://docs.langchain.com/oss/python/deepagents/sandboxes)
source: [LangSmith: sandboxes](https://docs.langchain.com/langsmith/sandboxes)

Q: What is the name of the built-in tool that runs shell commands?
A: `execute`
W: `bash`
W: `run_command`
W: `terminal`
E: A *shell* runs commands that you type, such as `pip install`. With `execute`, the agent can run them in its sandbox and read what they print. The Deep Agents harness has no tools with the other names.
id: execute-runs-shell-commands
section: build
tags: harness, tool-calling
source: [Deep Agents: tools](https://docs.langchain.com/oss/python/deepagents/tools)
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: Which tools of the Deep Agents harness let an agent work with files and commands in its sandbox?
A: `read_file`
A: `write_file`
A: `execute`
W: `task`
W: `write_todos`
E: With `read_file` and `write_file`, the agent handles files, and with `execute`, it runs commands. `task` hands work to a *subagent*, a helper agent, and `write_todos` only keeps a to-do list.
id: built-in-tools-for-the-sandbox
type: multiple_select
section: build
tags: harness, tool-calling
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [Deep Agents: tools](https://docs.langchain.com/oss/python/deepagents/tools)
source: [Deep Agents: overview](https://docs.langchain.com/oss/python/deepagents/overview)

Q: Your agent should run `git clone` in its sandbox. Which built-in tool does it use?
A: `execute`
W: `write_file`
W: `grep`
W: `task`
E: `git` is a program that you start with a command, and `execute` runs any command in the sandbox's *shell*. `write_file` only creates files, `grep` only searches them, and `task` hands work to a subagent.
id: git-runs-through-execute
section: build
tags: harness, tool-calling
source: [Deep Agents: tools](https://docs.langchain.com/oss/python/deepagents/tools)
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: Which of these agents benefit most from a sandbox?
A: A data analyst agent that calculates statistics
A: A report-writing agent that creates documents
A: A coding agent that tests its own code
W: A support agent that answers simple questions
W: A translation agent that replies in the chat
E: A sandbox is an isolated computer for the agent. That helps when it works with files or runs code: analyzing data, creating documents, testing programs. Agents that only write chat messages don't need one.
id: agents-that-benefit-from-a-sandbox
type: multiple_select
section: build
source: [Deep Agents: sandboxes](https://docs.langchain.com/oss/python/deepagents/sandboxes)
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: An agent can't install packages in its sandbox by itself.
A: False
E: The agent can run any command in its sandbox. So if a script needs a *package*, ready-made code from other people, it can get that with `pip install`. You don't have to prepare everything beforehand.
id: agent-installs-packages-in-its-sandbox
section: build
tags: tool-calling
source: [Deep Agents: sandboxes](https://docs.langchain.com/oss/python/deepagents/sandboxes)
source: [LangSmith: sandboxes](https://docs.langchain.com/langsmith/sandboxes)

Q: Which sandbox provider does Managed Agents use?
A: LangSmith Sandboxes
W: Daytona Sandboxes
W: E2B Sandboxes
W: Modal Sandboxes
E: LangSmith has sandboxes of its own, and Managed Agents uses those, so you need no account elsewhere. Daytona, E2B, and Modal are other providers. They work with agents that you build with the Deep Agents library.
id: managed-agents-use-langsmith-sandboxes
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [Deep Agents: sandboxes](https://docs.langchain.com/oss/python/deepagents/sandboxes)

Q: When does Managed Agents create a sandbox for an agent?
A: When the agent needs one for the first time
W: When the user starts a new thread
W: When you deploy the agent with `mda deploy`
W: When the main agent calls a subagent
E: Managed Agents opens a sandbox only when the agent first works with a file or runs a command. A *thread* is one conversation, and many of them, like a short chat, need no sandbox at all.
id: sandbox-is-created-on-first-use
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: Which option of `define_sandbox` tells Managed Agents when to clean up an unused sandbox?
A: `idle_ttl_seconds`
W: `default_timeout`
W: `snapshot_name`
W: `proxy_config`
E: *Idle* means unused, and *TTL* is short for "time to live": after that many seconds without use, the sandbox is deleted. `default_timeout` limits one command, `snapshot_name` picks the starting point, and `proxy_config` is about web requests.
id: idle-ttl-decides-the-clean-up
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: Which of these change the environment that new sandboxes start from?
A: A `setup.sh` script in the `sandbox/` folder
A: The `docker_image` argument of `define_sandbox`
W: The `default_timeout` argument of `define_sandbox`
W: The packages listed in `pyproject.toml`
W: The rules written in `instructions.md`
E: `docker_image` sets the *base image*, a system such as Linux with Python, and `setup.sh` can add packages to it. New sandboxes start from the result. Packages in `pyproject.toml` are for your agent's code, which runs outside the sandbox.
id: ways-to-customize-a-sandbox
type: multiple_select
section: build
tags: project-structure
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)

Q: What does a **sandbox proxy** do?
A: It helps keep keys and other secrets out of the sandbox
W: It saves a copy of the sandbox's files before they're deleted
W: It lets several agents work in the same sandbox
W: It prepares the sandbox, so that new ones start faster
E: The proxy stands outside the sandbox and passes on its web requests. That's where it adds an API key, so code in the sandbox never gets to see it. A fast start is the job of a *snapshot*.
id: what-the-sandbox-proxy-does
section: deploy
tags: deployment, terminology
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [LangSmith: sandbox auth proxy](https://docs.langchain.com/langsmith/sandbox-auth-proxy)

Q: What do you have to do to declare a sandbox for your agent?
A: Create a `sandbox/__init__.py` that calls `define_sandbox`
W: Create a `sandbox.py` next to `agent.py` that calls `define_sandbox`
W: Create a `sandbox/SANDBOX.md` that describes the sandbox
W: Run `mda sandbox create`, and then deploy your project again
E: Managed Agents looks for the file `sandbox/__init__.py`. If it's there, the agent gets a *sandbox*, an isolated computer. A `sandbox.py` or a `SANDBOX.md` would go unnoticed, and there's no `mda sandbox create`.
id: declare-a-sandbox
section: build
tags: project-structure
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)

Q: Which `sandbox/__init__.py` defines a valid sandbox while adhering to runtime conventions?
A:
```python
from managed_deepagents import define_sandbox

sandbox = define_sandbox(
    idle_ttl_seconds=600,
    default_timeout=600,
)
```
W:
```python
from managed_deepagents import define_sandbox

my_sandbox = define_sandbox(
    idle_ttl_seconds=600,
    default_timeout=600,
)
```
W:
```python
from deepagents import define_sandbox

sandbox = define_sandbox(
    idle_ttl_seconds=600,
    default_timeout=600,
)
```
W:
```python
sandbox = {
    "idle_ttl_seconds": 600,
    "default_timeout": 600,
}
```
E: Three things must be right: `define_sandbox` comes from `managed_deepagents`, the file calls it, and the result is named `sandbox`, because that's the variable Managed Agents looks for. Each wrong file misses one of them.
id: valid-sandbox-init-py
section: build
tags: project-structure
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: What does `idle_ttl_seconds` set for a sandbox in Managed Agents?
A: How long it can sit unused before it's deleted
W: How long one command can run before it's stopped
W: How long it can exist in total before it's deleted
W: How long the agent waits for it before giving up
E: It counts only the time in which nothing happens: with `idle_ttl_seconds=1800`, a sandbox is deleted after half an hour without use. One that's in use can live much longer. The limit for a single command is `default_timeout`.
id: idle-ttl-seconds-definition
section: build
tags: deployment, terminology
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: When a sandbox is deleted, Agent Server keeps a copy of its files.
A: False
E: Deleting a sandbox deletes everything in it, and there's no way to get it back. *Agent Server*, the software that runs the agent, keeps the conversation itself, but not the files in the sandbox.
id: deleted-sandbox-files-are-not-kept
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [Agent Server: threads](https://docs.langchain.com/langsmith/use-threads)

Q: What does `default_timeout` set for a sandbox in Managed Agents?
A: How long one command can run before it's stopped
W: How long the sandbox can sit unused before it's deleted
W: How long the agent can work on a message before it's stopped
W: How long the proxy waits for a website before giving up
E: A command can hang and never finish. With `default_timeout=60`, it's stopped after a minute, so the agent can go on. How long a sandbox may sit unused is up to `idle_ttl_seconds`.
id: default-timeout-definition
section: build
tags: guardrails, terminology
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: `mda init` creates a `sandbox/__init__.py` by default.
A: True
E: `mda init` makes the files for a new project, and this one gives the agent a *sandbox*, an isolated computer. If your agent needs none, add `--no-sandbox`, or delete the `sandbox/` folder later.
id: mda-init-adds-a-sandbox
section: build
tags: cli, defaults
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: An agent uses one sandbox for all of its threads.
A: False
E: A *thread* is one conversation, and each one gets a sandbox of its own. So files from one user's conversation don't turn up in another's. Within the thread, the agent keeps using the same sandbox.
id: each-thread-has-its-own-sandbox
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: Two agents that you deploy separately work in the same sandbox.
A: False
E: A sandbox belongs to one *thread*, a conversation with one agent. So each agent works in its own, and can't read, change, or delete the other's files.
id: separate-agents-have-separate-sandboxes
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: An agent and its subagents share one sandbox.
A: True
E: A *subagent* is a helper agent that does part of the work. Both see the same files, so the main agent can save its data once and let several helpers read it. They can also overwrite each other's files.
id: agent-and-subagents-share-a-sandbox
section: build
tags: harness
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: What should you do with things in a sandbox that you want to keep, or share with other agents?
A: Move them out of the sandbox
W: Save them in the sandbox's `/workspace` folder
W: Let a subagent save them in the sandbox
W: Raise the sandbox's `idle_ttl_seconds`
E: A sandbox is deleted once nobody has used it for a while. A higher `idle_ttl_seconds` only puts that off, and a subagent works in the same sandbox. Download files, and save knowledge in the agent's *memory*.
id: keep-results-outside-the-sandbox
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [Managed Agents: subagents](https://docs.langchain.com/langsmith/python/managed-agents-subagents)

Q: After a sandbox is deleted, it's gone permanently.
A: True
E: Deleting a sandbox can't be undone, and its conversation doesn't get a new one. To work with files and commands again, you start a new *thread*, which is a new conversation.
id: deleted-sandbox-is-gone-for-good
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: What is the default of both `default_timeout` and `idle_ttl_seconds`?
A: 600 seconds (10 minutes)
W: 60 seconds (1 minute)
W: 1,800 seconds (30 minutes)
W: 3,600 seconds (1 hour)
E: After 10 minutes, a command that's still running is stopped, and a sandbox that nobody uses is deleted. Both options count in seconds, and you can set them to other values in `define_sandbox`.
id: sandbox-time-limits-default-to-600
section: build
tags: defaults
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: What's a good reason to raise `default_timeout`?
A: Your agent runs a big test suite that takes longer than 10 minutes
W: Your agent runs hundreds of short commands, one after another
W: Your users often come back to a conversation after more than an hour
W: Your agent calls a website that only answers with an API key
E: The limit counts for each command on its own, and it's 10 minutes by default. One long test run would be cut off, but many short commands wouldn't. For users who come back later, raise `idle_ttl_seconds`.
id: when-to-raise-default-timeout
section: build
tags: defaults, guardrails
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: In a Managed Agents project, `sandbox/__init__.py` is **managed configuration**.
A: True
E: Managed Agents finds the file by itself and turns on the sandbox, so you don't import it in `agent.py`. *Application code*, such as your own tools, only takes effect when `agent.py` imports it.
id: sandbox-is-managed-configuration
section: build
tags: project-structure, terminology
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)

Q: What does LangChain call the environment that a sandbox's `setup.sh` runs on?
A: The base image
W: The snapshot
W: The registry
W: The proxy
E: The *base image* is a frozen copy of a whole system, such as Linux with Python. `setup.sh` runs on it once, and the result is saved as the *snapshot*. A *registry* is the place where images are stored.
id: base-image-definition
section: build
tags: terminology
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [LangSmith: sandbox snapshots](https://docs.langchain.com/langsmith/sandbox-snapshots)

Q: What is LangSmith's default base image for sandboxes?
A: Ubuntu with Python, Git, and curl
W: Ubuntu with nothing but a shell
W: Alpine Linux with Python and Git
W: The image that your deployment runs on
E: *Ubuntu* is a common version of Linux. LangSmith adds programs that agents often need: Python runs scripts, Git manages code, and curl calls web addresses. So the agent can start working without installing them first.
id: default-sandbox-base-image
section: build
tags: defaults
source: [LangSmith: sandbox snapshots](https://docs.langchain.com/langsmith/sandbox-snapshots)
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: When can a sandbox's `setup.sh` run?
A: When you run `mda deploy`
A: When you run `mda dev`
W: When you run `mda init`
W: When a user starts a new thread
W: When the agent gets a new sandbox
E: `setup.sh` prepares the environment once, and the result is saved as a *snapshot*. New sandboxes are copied from it, so they skip the script. Deploying again reuses the snapshot, too, until you change `setup.sh`.
id: when-setup-sh-runs
type: multiple_select
section: build
tags: cli, deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: What is a sandbox **snapshot** in Managed Agents?
A: The saved result of running `setup.sh` on the base image
W: An automatic backup of a sandbox, made before it's deleted
W: A picture of the sandbox's screen that the agent can look at
W: A record of the agent's progress, saved after each step
E: `setup.sh` installs packages once, and the finished environment is saved as a snapshot, ready to be copied. It isn't a backup: files that an agent creates later don't get into it. The agent's saved progress is a *checkpoint*.
id: sandbox-snapshot-definition
section: build
tags: terminology
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [LangGraph: checkpointers](https://docs.langchain.com/oss/python/langgraph/checkpointers)

Q: Your project has a `sandbox/setup.sh`. What is each new sandbox a copy of?
A: The snapshot
W: The base image
W: The `setup.sh` file
W: The last sandbox that the agent used
E: The *snapshot* is the base image plus everything that `setup.sh` installed, saved once. A copy of it is ready at once. The base image alone would lack those packages, and running `setup.sh` again each time would be slow.
id: new-sandboxes-copy-the-snapshot
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: What are the benefits of sandbox snapshots?
A: Agents start working sooner, because nothing has to be installed first
A: Agents behave more consistently, because all sandboxes start with the same packages
W: API keys are safer, because code in the sandbox never sees them
W: Results last longer, because deleted sandboxes can be restored
W: Agents work together more easily, because they share one sandbox
E: The packages are installed once, and each new sandbox is a copy of the result. That saves time and gives every sandbox the same start. A snapshot holds no later work, and keys are the job of the *proxy*.
id: snapshot-benefits
type: multiple_select
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [LangSmith: sandbox snapshots](https://docs.langchain.com/langsmith/sandbox-snapshots)

Q: From its sandbox, an agent can read the values in your `.env` file.
A: False
E: `.env` holds keys, and a key in the sandbox could leak, so Managed Agents doesn't pass them on. If a request from the sandbox needs a key, the sandbox *proxy* can add it on the way out.
id: env-values-stay-out-of-the-sandbox
section: deploy
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [Deep Agents: sandboxes](https://docs.langchain.com/oss/python/deepagents/sandboxes)

Q: While `setup.sh` runs, it can use the values in your `.env` file.
A: True
E: For example, the script can use a *token*, a kind of password, to fetch private code. But it must not write a secret to a file: everything on disk ends up in the *snapshot*, and so in each new sandbox.
id: setup-sh-can-use-env-values
section: deploy
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: What does the `docker_image` argument of `define_sandbox` do?
A: It replaces LangSmith's default base image with another one
W: It sets the image that your agent is deployed with
W: It lets the agent start Docker containers in its sandbox
W: It saves the finished sandbox as a new Docker image
E: The *base image* is a frozen copy of a whole system, such as Linux with Python. With `docker_image`, you pick your own. The agent itself runs on a server outside the sandbox, so its deployment doesn't change.
id: docker-image-sets-the-base-image
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: What is the `registry` argument of `define_sandbox` for?
A: It lets a sandbox use a base image from a private registry
W: It lists the websites that the sandbox is allowed to reach
W: It lists the packages that are installed in each new sandbox
W: It publishes the sandbox's snapshot, so that others can use it
E: A *registry* is a store for Docker images. A private one asks for a login, so `registry` says where it is, which username to use, and where the password is kept. The password itself stays out of the file.
id: registry-is-for-private-images
section: build
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: Where does the sandbox proxy sit?
A: Between the sandbox and the internet
W: Between the user and the agent
W: Between the agent and its model
W: Between the agent and its subagents
E: A *proxy* is a go-between that passes on requests. This one stands outside the sandbox, on the way to the web. There it can add an API key to a request, or block a website that isn't allowed.
id: where-the-sandbox-proxy-sits
section: build
tags: deployment
source: [LangSmith: sandbox auth proxy](https://docs.langchain.com/langsmith/sandbox-auth-proxy)
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)

Q: What goes through the sandbox proxy?
A: All web requests that leave the sandbox
W: All shell commands that run in the sandbox
W: All messages that users send to the agent
W: All files that the agent writes in the sandbox
E: The proxy is the sandbox's way out to the web, so it can add keys to requests and block websites. Commands and files stay inside the sandbox, and users' messages go straight to the agent.
id: what-goes-through-the-sandbox-proxy
section: build
tags: deployment
source: [LangSmith: sandbox auth proxy](https://docs.langchain.com/langsmith/sandbox-auth-proxy)

Q: What can the sandbox proxy add to outgoing web requests, so that a key stays out of the sandbox?
A: Headers
W: Query parameters
W: Form fields
W: File attachments
E: A *header* is a line of extra information that travels with a web request, such as `Authorization` with an API key. The proxy adds it outside the sandbox, so code in the sandbox never sees the key.
id: sandbox-proxy-adds-headers
section: deploy
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [LangSmith: sandbox auth proxy](https://docs.langchain.com/langsmith/sandbox-auth-proxy)

Q: The sandbox proxy can control which websites a sandbox reaches.
A: True
E: You give the proxy either an *allow list*, so that the sandbox reaches only the addresses on it, or a *deny list*, which blocks the ones on it. Using both at once isn't possible.
id: sandbox-proxy-controls-websites
section: build
tags: guardrails
source: [LangSmith: sandbox auth proxy](https://docs.langchain.com/langsmith/sandbox-auth-proxy)

Q: LangSmith **workspace secrets** are stored directly inside your project's `.env` file.
A: False
E: Workspace secrets are saved in LangSmith's settings, for everyone in one *workspace*, a team's own area there. `.env` is a file in your project, and its values go only to that project's deployment.
id: workspace-secrets-are-not-env-values
section: deploy
tags: deployment, terminology
source: [LangSmith: workspace secrets](https://docs.langchain.com/langsmith/workspace-secrets)
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)

Q: What can you use in the sandbox proxy's headers instead of a workspace secret?
A: A connection
W: A snapshot
W: An allow list
W: A private registry
E: A *connection* is a saved login to another service, such as GitHub. It can belong to the user who's asking, so that the agent acts in their name. A workspace secret is the same for everyone.
id: connection-instead-of-workspace-secret
section: deploy
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: Which of these is a valid configuration of the sandbox proxy?
A:
```python
proxy_config = {
    "rules": [{
        "name": "openai-api",
        "match_hosts": ["api.openai.com"],
        "headers": [{
            "name": "Authorization",
            "type": "workspace_secret",
            "value": "Bearer {OPENAI_API_KEY}",
        }],
    }],
    "access_control": {
        "allow_list": ["api.openai.com"],
    },
}
```
W:
```python
proxy_config = {
    "rules": [{
        "name": "openai-api",
        "match_hosts": ["https://api.openai.com"],
        "headers": [{
            "name": "Authorization",
            "type": "workspace_secret",
            "value": "Bearer {OPENAI_API_KEY}",
        }],
    }],
    "access_control": {
        "allow_list": ["api.openai.com"],
    },
}
```
W:
```python
proxy_config = {
    "rules": [{
        "name": "openai-api",
        "match_hosts": ["api.openai.com"],
        "headers": {
            "Authorization": "Bearer {OPENAI_API_KEY}",
        },
    }],
    "access_control": {
        "allow_list": ["api.openai.com"],
    },
}
```
W:
```python
proxy_config = {
    "rules": [{
        "name": "openai-api",
        "match_hosts": ["api.openai.com"],
        "headers": [{
            "name": "Authorization",
            "type": "workspace_secret",
            "value": "Bearer {OPENAI_API_KEY}",
        }],
    }],
    "access_control": {
        "allow_list": ["api.openai.com"],
        "deny_list": ["example.com"],
    },
}
```
E: A rule lists `match_hosts` as bare names, without `https://`, and each header has a `name`, a `type`, and a `value`. `access_control` takes an allow list or a deny list, not both. Each wrong configuration breaks one of these rules.
id: valid-sandbox-proxy-config
section: deploy
tags: deployment
source: [Managed Agents: sandboxes](https://docs.langchain.com/langsmith/python/managed-agents-sandboxes)
source: [LangSmith: sandbox auth proxy](https://docs.langchain.com/langsmith/sandbox-auth-proxy)

### Connections

Q: What is a **connection** in Managed Agents?
A: A link between your agent and an external service
W: A link between your agent and one of its subagents
W: A link between your project and its deployment
W: A link between a user's browser and your agent
E: With a connection, your agent can use a service such as GitHub or Notion. The *credential* for it, a key or a login, is stored in your LangSmith workspace, and your agent's code fetches it while it runs.
id: connection-definition
section: deploy
tags: deployment, terminology
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: A deployed agent's runtime and its LangSmith workspace are the same environment.
A: False
E: The *runtime* is the server that runs your agent's code. The *workspace* is a team's own area in LangSmith, with the connections that all of its agents can use. A running agent asks the workspace for a connection's credential.
id: runtime-vs-workspace
section: deploy
tags: deployment, terminology
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [LangSmith: workspaces](https://docs.langchain.com/langsmith/administration-overview)

Q: A deployed agent reads the credentials of its connections from environment variables.
A: False
E: *Environment variables* are values that a program gets when it starts, such as those from `.env`. A connection's credential stays in your LangSmith workspace instead, and the agent's code fetches it with `connections.get(...)` when it needs it.
id: connection-credentials-are-not-env-variables
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: A LangSmith workspace secret can return a different value, depending on which user is asking.
A: False
E: A workspace secret is a name with one value, such as `OPENAI_API_KEY`. It's the same for everyone until somebody changes it. A *connection*, though, can look up the credential of the person who's asking, such as their GitHub login.
id: workspace-secret-has-one-value
section: deploy
tags: deployment
source: [LangSmith: workspace secrets](https://docs.langchain.com/langsmith/workspace-secrets)
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: In a custom tool, which code fetches the credential of a connection?
A:
```python
tavily_key = await connections.get(
    "organization-tavily",
    {"type": "agent"},
)
```
W:
```python
tavily_key = connections.get(
    "organization-tavily",
    {"type": "agent"},
)
```
W:
```python
tavily_key = await connections.get(
    "organization-tavily",
    {"owner": "agent"},
)
```
W:
```python
tavily_key = await connections.get(
    "agent",
    {"slug": "organization-tavily"},
)
```
E: First comes the connection's name, and then who owns the credential, always as a `type`. The code has to wait for the answer from LangSmith with `await`. Without it, `tavily_key` isn't the credential yet.
id: valid-connections-get-call
section: deploy
tags: deployment, tool-calling
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)

Q: What are the benefits of **connections** in Managed Agents?
A: Credentials are stored in your workspace instead of your project
A: Your keys aren't deployed along with your code
A: You can replace a key without deploying again
A: Each user of your agent can have their own credential
A: The OAuth steps between users and a service are done for you
W: The model chooses the right credential for each task
W: Your agent can use a service without an account there
W: One deployment can use the credentials of all the others
E: Your code fetches a credential from LangSmith while the agent runs, so keys stay out of your project. Each deployment has credentials of its own. *OAuth* is how people let an app use their account without sharing a password.
id: benefits-of-connections
type: multiple_select
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: A value that your deployed agent gets from `.env` is the same for all of its users.
A: True
E: `mda deploy` passes the values on as *deployment secrets*, with one value for each name. If each user needs their own login to a service, use a *connection*, which can look up the credential of the person who's asking.
id: env-values-are-the-same-for-all-users
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: deploy an agent](https://docs.langchain.com/langsmith/python/managed-agents-deploy)

Q: You can create a deployment secret without putting it in your `.env` file.
A: True
E: In LangSmith, open your agent under "Agent Servers", and create a new *revision*, a new version of it. There you can enter secrets yourself. Only `mda deploy` depends on the file: it takes deployment secrets from `.env` and nowhere else.
id: deployment-secrets-without-env-file
section: deploy
tags: cli, deployment
source: [Agent Server: revisions](https://docs.langchain.com/langsmith/agent-server-revisions)
source: [Managed Agents: deploy an agent](https://docs.langchain.com/langsmith/python/managed-agents-deploy)

Q: To change a deployment secret, you have to deploy your agent again.
A: True
E: Deployment secrets belong to a *revision*, one deployed version of your agent, so a new value needs a new revision. In a *connection*, you can replace a credential without that, and the agent uses it from the next run on.
id: changed-deployment-secret-needs-a-deploy
section: deploy
tags: deployment
source: [LangSmith: control plane](https://docs.langchain.com/langsmith/control-plane)
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: To change a workspace secret, you have to deploy your agent again.
A: False
E: You change it in LangSmith's settings, because it belongs to a *workspace*, a team's own area there. Only a *deployment secret* belongs to a *revision*, one deployed version of your agent, and needs a deploy to change.
id: changed-workspace-secret-needs-no-deploy
section: deploy
tags: deployment
source: [LangSmith: workspace secrets](https://docs.langchain.com/langsmith/workspace-secrets)
source: [LangSmith: control plane](https://docs.langchain.com/langsmith/control-plane)

Q: You can deploy a new version of your agent without running `mda deploy`.
A: True
E: In LangSmith, open your agent under "Agent Servers", and create a new *revision*, a new version of it. If LangSmith builds your agent from GitHub, it can even deploy by itself each time you push new code there.
id: redeploy-without-mda-deploy
section: deploy
tags: cli, deployment
source: [Agent Server: revisions](https://docs.langchain.com/langsmith/agent-server-revisions)
source: [Managed Agents: deploy an agent](https://docs.langchain.com/langsmith/python/managed-agents-deploy)

Q: What does `{"type": "agent"}` mean in `connections.get(...)`?
A: The agent uses the same credential for every user
W: The agent uses the credential of the user it's talking to
W: The agent decides by itself which credential it uses
W: The agent keeps the credential away from its subagents
E: The credential belongs to the agent itself, so all users share it. That fits a web search, for example, where one key is enough for everyone. With `{"type": "user"}`, the agent would use the account of the person who's asking.
id: connection-type-agent
section: deploy
tags: deployment, terminology
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)

Q: What does `{"type": "user"}` mean in `connections.get(...)`?
A: The agent uses the credential of the user it's talking to
W: The agent uses the same credential for every user
W: The agent uses the credential of whoever deployed it
W: The agent asks the user to type a key into the chat
E: Each person connects their own account, and the agent then acts as them. In Notion, for example, it finds only the pages that this person can see. With `{"type": "agent"}`, all users would share one credential.
id: connection-type-user
section: deploy
tags: deployment, terminology
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)

Q: Where in your project do you usually call `connections.get(...)`?
A: In the code of a tool
W: In `identity.py`
W: In `instructions.md`
W: In the `.env` file
E: A *tool* is a function that the agent can call, such as a web search, and that's where it needs a credential. `identity.py` checks who the user is, `instructions.md` is text for the model, and `.env` only holds values.
id: connections-get-belongs-in-tools
section: deploy
tags: project-structure, tool-calling
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: project structure](https://docs.langchain.com/langsmith/python/managed-agents-project-structure)

Q: `mda deploy` sends the credentials of your connections along with your code.
A: False
E: Your code has only the connection's name. The credential stays in your LangSmith workspace, and the agent fetches it from there while it runs. The values in `.env` are different: `mda deploy` does pass those on.
id: credentials-are-not-deployed-with-the-code
section: deploy
tags: cli, deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: deploy an agent](https://docs.langchain.com/langsmith/python/managed-agents-deploy)

Q: What does it mean that a connection's credential is **agent-owned**?
A: It belongs to one deployment, and all of its users share it
W: It belongs to one workspace, and all of its agents share it
W: It belongs to one user, and only their own runs can use it
W: It belongs to one run, and it's deleted when the run ends
E: A *deployment* is your agent on its server. Another agent in your LangSmith *workspace*, a team's own area, can use the same connection, but needs its own credential. One that belongs to a single user is *user-owned*.
id: agent-owned-credential-definition
section: deploy
tags: deployment, terminology
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: What can an agent-owned connection do that a workspace secret can't?
A: Give each agent a different credential
W: Give each user a different credential
W: Keep a credential out of your code
W: Hold an API key for a web service
E: Several agents can use the same connection, and each gets its own credential. A workspace secret has one value for the whole *workspace*, a team's own area in LangSmith. A different credential for each user takes a *user-owned* connection.
id: agent-owned-connection-vs-workspace-secret
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [LangSmith: workspace secrets](https://docs.langchain.com/langsmith/workspace-secrets)

Q: When does the **credential gate** check whether a user has connected the accounts that a run needs?
A: Before the model's first turn
W: Each time a tool is called
W: When you run `mda deploy`
W: After the model's last turn
E: The gate is a check at the start of a run. If the user hasn't connected an account that it needs, such as Notion, the run pauses, and asks for all the missing ones at once.
id: when-the-credential-gate-checks
section: deploy
tags: deployment, harness
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: Even after the credential gate, a tool can still pause the run to ask the user for access to an account.
A: True
E: The *credential gate* is a check before the model's first turn. But if a tool calls `connections.get(...)` later, and the user hasn't connected that account yet, the run pauses right there. This pause is called an *authorization interrupt*.
id: authorization-interrupt-after-the-gate
section: deploy
tags: deployment, tool-calling
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)

Q: A custom tool looks up the user's GitHub credential, but the user hasn't connected GitHub yet. The credential gate then pauses the run.
A: False
E: The run does pause, but not because of the *credential gate*. That check comes before the model's first turn, and here the model has already called a tool. The tool's own lookup causes the pause, an *authorization interrupt*.
id: missing-credential-in-a-custom-tool
section: deploy
tags: deployment, tool-calling
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)

Q: An agent-owned credential stays the same when you deploy a new revision of your agent.
A: True
E: A *revision* is one version of your agent. The credential belongs to the *deployment*, your agent on its server, and not to one of its versions. So the new version goes on using the same one.
id: agent-owned-credential-across-revisions
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [LangSmith: control plane](https://docs.langchain.com/langsmith/control-plane)

Q: To fetch a user-owned credential, your code has to pass the user's ID to `connections.get(...)`.
A: False
E: Your code only says `{"type": "user"}`. Managed Agents knows who started the run, for example from their Slack message or from their sign-in to your app, and returns that person's credential.
id: user-owned-lookup-needs-no-user-id
section: deploy
tags: deployment, tool-calling
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: identity](https://docs.langchain.com/langsmith/python/managed-agents-identity)

Q: What is a **grant** in a Managed Agents connection?
A: The saved permission to use someone's account
W: The role that lets a user call your agent
W: The OAuth app that you register with a service
W: The API key that all users of an agent share
E: With *OAuth*, a person signs in to a service such as GitHub, and allows the agent to use their account. The grant is that permission, saved for later. An API key is a credential too, but needs no sign-in.
id: grant-definition
section: deploy
tags: deployment, terminology
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: A service gives you one fixed API key, and all users of your agent share it. Which kind of connection fits?
A: An opaque secret
W: A general OAuth connection
W: An MCP OAuth connection
W: A client credentials connection
E: An *opaque secret* is a fixed value, such as an API key, that the agent uses for everyone. The other three use *OAuth*: there, a person or the app itself signs in to get access.
id: connection-for-a-fixed-api-key
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: Your agent should act as each user on an MCP server. The server supports OAuth, and registers new apps by itself. Which kind of connection fits?
A: An MCP OAuth connection
W: A general OAuth connection
W: A client credentials connection
W: An opaque secret
E: An *MCP server* offers a service's tools to agents. With MCP OAuth, Managed Agents finds out by itself how to sign in there, and each user connects their own account. For *general OAuth*, you'd have to register an app first.
id: connection-for-an-mcp-server
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: MCP servers](https://docs.langchain.com/langsmith/python/managed-agents-mcp-connectors)

Q: Your agent should act as each user in a service that has a normal API, but no MCP server. Which kind of connection fits?
A: A general OAuth connection
W: An MCP OAuth connection
W: A client credentials connection
W: An opaque secret
E: With *general OAuth*, you register an app with the service, and each user allows it to use their own account. Client credentials and an opaque secret give all users the same access, and MCP OAuth needs an MCP server.
id: connection-for-a-normal-api
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: Your agent should sign in to a service as an app, and not as a person. The service gives you a client ID and a client secret for that. Which kind of connection fits?
A: A client credentials connection
W: An OAuth connection with `--authorize`
W: An OAuth connection where each user signs in
W: An opaque secret
E: *Client credentials* are the app's own name and password, so no person ever has to sign in. With `--authorize`, you'd sign in once yourself, with an account that everyone shares. That's for services that only let people sign in.
id: connection-for-app-credentials
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: All users of your agent should share one account at a service. People can sign in there, but it has no API keys, and no credentials for apps. Which kind of connection fits?
A: An OAuth connection with `--authorize`
W: An OAuth connection where each user signs in
W: A client credentials connection
W: An opaque secret
E: With `--authorize`, you sign in once, best with an account that belongs to your team, and the agent uses it for everyone. An *opaque secret* would need a fixed key, and *client credentials* a sign-in for apps.
id: connection-for-a-shared-account
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: Who owns the credentials of an OAuth connection by default?
A: The user who signs in
W: The deployment that uses them
W: The workspace that stores them
W: The developer who created it
E: By default, each user signs in to the service, and the agent acts as them. With `--authorize`, you sign in once instead, and that credential belongs to the *deployment*, your agent on its server. All users then share it.
id: oauth-credentials-are-user-owned-by-default
section: deploy
tags: defaults, deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: What are the three modes of `mda connections create`?
A: Opaque secret
A: General OAuth
A: MCP OAuth
W: Workspace secret
W: Client credentials
W: OAuth with `--authorize`
E: An *opaque secret* is a fixed key. The two *OAuth* modes let someone sign in, through an app that you register or at an *MCP server*, which offers tools to agents. Client credentials and `--authorize` are only variants of OAuth.
id: three-modes-of-connections-create
type: multiple_select
section: deploy
tags: cli, deployment
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: You choose a name for a connection, and your code passes it to `connections.get(...)`. What is this name called?
A: The slug
W: The provider
W: The scope
W: The client ID
E: A *slug* is a short name in lowercase letters, such as `organization-tavily`. The *provider* is the service itself, a *scope* is something that the agent may do there, and a *client ID* belongs to an OAuth app.
id: connection-slug-definition
section: deploy
tags: terminology
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: Which command stores a fixed API key as an opaque secret?
A:
```bash
mda connections create organization-tavily \
  --secret-from-env TAVILY_API_KEY
```
W:
```bash
mda connections create TAVILY_API_KEY \
  --secret-from-env organization-tavily
```
W:
```bash
mda connections create organization-tavily \
  --oauth TAVILY_API_KEY
```
W:
```bash
mda connections add organization-tavily \
  --secret-from-env TAVILY_API_KEY
```
E: First comes the name that you choose, in lowercase letters. `--secret-from-env` then says which *environment variable* holds the key, so the key itself isn't in the command. `--oauth` expects a service, such as `github`, and there is no `add`.
id: valid-opaque-secret-command
section: deploy
tags: cli, deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)

Q: Before you can create an agent-owned credential, you have to deploy your agent at least once.
A: True
E: The credential belongs to the *deployment*, your agent on its server, so that has to exist first. After that, a new or changed credential doesn't need another deploy: the agent uses it from the next run on.
id: deploy-before-an-agent-owned-credential
section: deploy
tags: cli, deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: Two of your agents use the same connection. By default, how does `mda connections create` know which of them gets the agent-owned credential?
A: By the project folder that you run it in
W: By the name that the connection has
W: By the agent that you deployed last
W: By the workspace that you signed in to
E: The command looks for a project in the current folder, and the credential goes to that agent. From any other folder, you can name the project with `--project`, or the agent's server with `--agent-server-id`.
id: project-folder-decides-who-gets-the-credential
section: deploy
tags: cli, defaults, deployment
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: Which command creates a **general OAuth** connection to GitHub?
A:
```bash
mda connections create frontend-github \
  --oauth github \
  --client-id "<your-client-id>" \
  --secret-from-env GITHUB_CLIENT_SECRET
```
W:
```bash
mda connections create github \
  --oauth frontend-github \
  --client-id "<your-client-id>" \
  --secret-from-env GITHUB_CLIENT_SECRET
```
W:
```bash
mda connections create frontend-github \
  --mcp github \
  --client-id "<your-client-id>" \
  --secret-from-env GITHUB_CLIENT_SECRET
```
W:
```bash
mda connections create frontend-github \
  --secret-from-env GITHUB_CLIENT_SECRET
```
E: `frontend-github` is the name that you choose, and `--oauth` takes a service from the catalog: `github`. `--mcp` takes the address of an MCP server, and no client ID. Without either of them, the command only stores a fixed secret.
id: valid-general-oauth-command
section: deploy
tags: cli, deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)

Q: Before you create a general OAuth connection, you have to register an OAuth app with the service.
A: True
E: The app tells the service who is asking for access to people's accounts. `mda connections create` needs its *client ID*, and usually its *client secret*, a kind of password. With *MCP OAuth*, all of this happens by itself.
id: general-oauth-needs-your-own-app
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: What is the **OAuth catalog** of Managed Agents?
A: A collection of OAuth settings for common services
W: A collection of OAuth apps that are ready to use
W: A list of the connections in your workspace
W: A list of the only services that you can connect
E: For services such as GitHub or Google, it knows where people sign in and what else OAuth needs, so you only add the ID and secret of your own app. For others, you enter those settings yourself.
id: oauth-catalog-definition
section: deploy
tags: deployment, terminology
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: How do you see which services are in the OAuth catalog of Managed Agents?
A: Run `mda connections catalog`
W: Run `mda connections list --catalog`
W: Run `mda connections get catalog`
W: Run `mda catalog`
E: `catalog` is a command of its own, below `mda connections`. It prints each service, and the page where you register an app. `list` shows the connections that you already have, and `get` shows one of them.
id: command-for-the-oauth-catalog
section: deploy
tags: cli
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)

Q: Before you create an MCP OAuth connection, you have to register an OAuth app with the service.
A: False
E: An *MCP server* offers a service's tools to agents. Many of them publish how to sign in, and register new apps by themselves, so Managed Agents takes care of that. You need no client ID and no client secret.
id: mcp-oauth-registers-by-itself
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: MCP servers](https://docs.langchain.com/langsmith/python/managed-agents-mcp-connectors)

Q: How do you create an **MCP OAuth** connection?
A: Add a `connection` to the server in `tools/mcp.py`, and run `mda connections create <slug>`
W: Add a `connection` to the server in `identity.py`, and run `mda connections create <slug>`
W: Add the server's client secret to `.env`, and run `mda connections create <slug> --oauth mcp`
W: Register an OAuth app with the server, and run `mda connections create <slug> --client-id <id>`
E: `tools/mcp.py` lists the *MCP servers* that offer tools to your agent. The command finds the server's address there, and the server says how to sign in. So you need no app, no client ID, and no client secret.
id: create-an-mcp-oauth-connection
section: deploy
tags: cli, project-structure
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: MCP servers](https://docs.langchain.com/langsmith/python/managed-agents-mcp-connectors)

Q: How do you see every connection in your LangSmith workspace?
A: Run `mda connections list`
W: Run `mda connections catalog`
W: Run `mda connections get --all`
W: Open your project's `tools/mcp.py`
E: `list` shows all of them, also those that this project doesn't use. `catalog` shows services with ready-made OAuth settings, and `get` shows a single connection. In `tools/mcp.py`, there's only what this one project declares.
id: command-for-all-connections
section: deploy
tags: cli
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)
source: [Managed Agents: mda commands](https://docs.langchain.com/langsmith/python/managed-agents-cli)

Q: A service can have separate OAuth setups for its API and its MCP server.
A: True
E: Notion is an example. An app that you register for its *API*, the way for programs to use Notion, has no access to its *MCP server*, which offers tools to agents. For that, you create an MCP OAuth connection.
id: separate-oauth-for-api-and-mcp-server
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: A tool asks for an agent-owned credential, but the connection only has a user-owned one. What happens?
A: The run fails
W: The run uses the user-owned credential
W: The run pauses until the user signs in
W: The run goes on without a credential
E: A lookup only accepts a credential of the owner that it asks for, and no user can provide the agent's own. If a *user-owned* credential is missing, the run pauses instead, and asks the user to sign in.
id: missing-agent-owned-credential
section: deploy
tags: deployment
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

### Schedules

Q: Under the hood, what is a **schedule** in Managed Agents?
A: A cron job on Agent Server
W: A cron job in your LangSmith workspace
W: A timer in the Deep Agents harness
W: A background process in the agent's sandbox
E: A *cron job* is a task that a server starts at set times, such as every morning at 8:00. *Agent Server*, the software that runs your agent, does this. The *workspace* is a team's own area in LangSmith.
id: schedule-is-a-cron-job
section: deploy
tags: deployment, terminology
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)
source: [Agent Server: cron jobs](https://docs.langchain.com/langsmith/cron-jobs)
source: [LangSmith: workspaces](https://docs.langchain.com/langsmith/administration-overview)

Q: Your project has a schedule for 8:00, and it's 8:00 now. What happens?
A: Agent Server starts a run with a message that you wrote in advance
W: Agent Server starts a run with the last message that a user wrote
W: Agent Server starts a run without any message for the agent
W: Agent Server starts the agent, which then waits for a message
E: *Agent Server*, the software that runs your agent, starts a *run*: the agent works on one message until it's done. The message is the *prompt* from your schedule, and arrives as if a user had just sent it.
id: what-happens-when-a-schedule-is-due
section: deploy
tags: deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)
source: [Agent Server: cron jobs](https://docs.langchain.com/langsmith/cron-jobs)

Q: What's the difference between **declared** and **runtime** schedules?
A: You write declared ones, and the agent creates runtime ones
W: Declared ones repeat, and runtime ones run only once
W: Declared ones belong to a user, and runtime ones to the agent
W: Declared ones run on Agent Server, and runtime ones in a sandbox
E: A *declared* schedule is a file in your project, fixed until you deploy again. The agent sets up a *runtime* schedule while it's running, for example when a user asks for a daily reminder. Both can repeat.
id: declared-vs-runtime-schedules
section: deploy
tags: deployment, terminology
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: How do you create a **declared schedule**?
A: Add a file to `schedules/` that calls `define_schedule(...)`
W: Pass a `schedules` argument to `define_deep_agent(...)`
W: Write a tool that calls `runtime.schedules.create(...)`
W: Run `mda schedules create` in your project's folder
E: The file says when the agent should start, with `cron`, and what it should do, with `prompt`. A time zone is optional. `runtime.schedules.create(...)` creates a *runtime* schedule instead, one that the agent sets up while it's running.
id: how-to-create-a-declared-schedule
section: deploy
tags: deployment, project-structure
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: You add a new file to `schedules/`. When does your deployed agent get the cron job for it?
A: At the end of `mda deploy`, once the new version is live
W: At the start of `mda deploy`, before the new version is built
W: As soon as you save the file, without another deploy
W: When a user first writes to the agent after the deploy
E: A *cron job* starts your agent at set times. It's created on the server that runs your agent, so this server has to be live first. With `--no-wait`, `mda deploy` ends before that, and creates no job.
id: when-a-new-schedule-gets-its-cron-job
section: deploy
tags: cli, deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)
source: [Managed Agents: deploy an agent](https://docs.langchain.com/langsmith/python/managed-agents-deploy)

Q: By default, `mda deploy` replaces the cron jobs of all your declared schedules, even if you haven't changed any of them.
A: True
E: A *cron job* starts your agent at set times. At the end of `mda deploy`, the jobs of the last deploy are deleted, and new ones are created from the files in `schedules/`. Schedules that the agent created itself stay.
id: mda-deploy-replaces-the-cron-jobs
section: deploy
tags: cli, defaults, deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: A deployed agent can create new schedules while it's running.
A: True
E: If the agent has a tool for it, a user can ask for a reminder every Monday, and the agent sets up the schedule itself. That's a *runtime schedule*. Schedules from your project's files are fixed when you deploy.
id: agents-can-create-schedules
section: deploy
tags: deployment, tool-calling
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: What keeps track of the time, and starts a scheduled run when it's due?
A: Agent Server
W: The Deep Agents harness
W: The LangSmith workspace
W: The agent's sandbox
E: The agent doesn't watch the clock itself. *Agent Server*, the software that runs it, keeps the schedule, and starts the agent when it's time. The *harness* is the loop that then works on the message.
id: agent-server-keeps-track-of-the-time
section: deploy
tags: deployment
source: [Agent Server: cron jobs](https://docs.langchain.com/langsmith/cron-jobs)
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)
source: [LangChain: runtimes, frameworks, and harnesses](https://docs.langchain.com/oss/python/concepts/products)

Q: As what kind of message does the agent get a schedule's `prompt`?
A: A user message
W: A system message
W: A tool message
W: An AI message
E: For the agent, it looks as if a person had just written to it. A *system message* holds the agent's standing instructions, a *tool message* the result of a tool, and an *AI message* the model's own answer.
id: schedule-prompt-is-a-user-message
section: deploy
tags: context-engineering, deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)
source: [LangChain: messages](https://docs.langchain.com/oss/python/langchain/messages)

Q: By default, all runs of a declared schedule take place in the same thread.
A: False
E: A *thread* is one conversation, with its own history. By default, each run gets a new one, which is deleted afterward, so tomorrow's run doesn't see today's conversation. If it should, give the schedule a *persistent* thread.
id: scheduled-runs-get-new-threads
section: deploy
tags: defaults, deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: When your agent creates a schedule while it's running, you have to deploy the agent again before the schedule works.
A: False
E: The agent creates the *cron job*, the server's timer for it, right away. A deploy is what a *declared* schedule needs, because that one is a file in your project. Later deploys don't affect schedules created at runtime.
id: runtime-schedules-need-no-deploy
section: deploy
tags: deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: In a tool, which code creates a schedule for the user?
A:
```python
await runtime.schedules.create(
    owner={"type": "user"},
    cron="0 9 * * 1",
    prompt="List my open tasks.",
)
```
W:
```python
await runtime.schedules.create(
    cron="0 9 * * 1",
    prompt="List my open tasks.",
)
```
W:
```python
await runtime.crons.create(
    owner={"type": "user"},
    cron="0 9 * * 1",
    prompt="List my open tasks.",
)
```
W:
```python
await define_schedule(
    owner={"type": "user"},
    cron="0 9 * * 1",
    prompt="List my open tasks.",
)
```
E: `runtime` is what a tool gets from Managed Agents while it runs, and `runtime.schedules` manages the schedules. Each call has to name the `owner`. `define_schedule(...)` is for files in `schedules/`, and there's no `runtime.crons`.
id: valid-schedules-create-call
section: deploy
tags: deployment, tool-calling
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: What do you have to do so that your agent can create schedules while it's running?
A: Give it a tool that creates schedules
W: Add a `schedules/` folder to your project
W: Set `schedules=True` in `define_deep_agent(...)`
W: Nothing, because every managed agent can do it
E: A *tool* is a function that the agent can call. Managed Agents has ready-made ones for schedules, `schedule_tools()`, but you have to add them to your agent's `tools` yourself. You can also write your own.
id: agent-needs-a-tool-for-schedules
section: deploy
tags: agent-definition, deployment, tool-calling
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)
source: [Managed Agents: tools](https://docs.langchain.com/langsmith/python/managed-agents-tools)

Q: Your agent creates a schedule with `owner={"type": "user"}`. What can it then do in the scheduled runs?
A: Use the accounts that this user has connected
W: Use the accounts that any of its users has connected
W: Use the accounts that this user hasn't connected yet
W: Use the accounts that are saved anywhere in your workspace
E: The schedule belongs to the person who asked for it. In each run, the agent acts as them, so it can use the accounts that they have connected, such as GitHub. With `{"type": "agent"}`, it would act as itself.
id: user-owned-schedule-runs-as-the-user
section: deploy
tags: deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: How many schedules can one file in `schedules/` define?
A: One
W: Up to 10
W: Up to 20
W: Any number
E: Managed Agents looks in each file for one variable with the name `schedule`. So a second schedule needs a file of its own. The limit of 20 is for *runtime* schedules, which the agent creates itself.
id: one-schedule-per-file
section: deploy
tags: deployment, project-structure
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: What decides the name of a declared schedule?
A: The name of its file
W: Its `name` argument
W: The name of its variable
W: The first line of its `prompt`
E: A schedule in `schedules/daily_digest.py` gets its name from the file. The variable inside is always called `schedule`, so it can't tell two schedules apart, and `define_schedule(...)` has no argument for a name.
id: declared-schedule-is-named-after-its-file
section: deploy
tags: deployment, project-structure
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: Your deployed agent has a declared schedule. How do you delete its cron job?
A: Delete its file, and run `mda deploy`
W: Delete its file, and wait until its next run
W: Call `runtime.schedules.delete(...)` in a tool
W: Run `mda schedules delete` in your project's folder
E: The file and the *cron job*, the server's timer for it, are two things. Deleting the file changes only your project, until `mda deploy` removes the job too. `runtime.schedules.delete(...)` is only for schedules created at runtime.
id: how-to-delete-a-declared-schedule
section: deploy
tags: cli, deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: All runs of a schedule can share one thread.
A: True
E: By default, each run gets a new *thread*, a conversation without any history. But you can give the schedule a *persistent* thread. Then all of its runs go on in the same conversation, and each one sees what came before.
id: scheduled-runs-can-share-a-thread
section: deploy
tags: deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: How do you make all runs of a declared schedule share one thread?
A: Set `thread={"mode": "persistent"}` in its file
W: Set `new_thread=False` in its file
W: Create a thread with the schedule's name in Studio
W: You can't, because each run needs its own thread
E: `mda deploy` then creates one *thread*, one conversation, for all runs of this schedule. You only add an `id` if it should be a certain thread. `new_thread` is an option for schedules that the agent creates at runtime.
id: persistent-thread-for-a-schedule
section: deploy
tags: deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: What does a tool always have to pass to `runtime.schedules.create(...)`?
A: Who owns the schedule
A: When it should run
A: What the agent should do then
W: Which time zone it uses
W: Which thread it runs in
W: What the schedule is called
E: Those are `owner`, `cron` or `at`, and `prompt` or `input`. A time zone is optional, but without one, 9:00 means 9:00 in *UTC*, the world's standard time, and not in the user's city.
id: what-a-runtime-schedule-needs
type: multiple_select
section: deploy
tags: defaults, deployment, tool-calling
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: A user asks for a schedule, and your agent creates it with `owner={"type": "agent"}`. Whose credentials can its runs use?
A: Only the agent's own
W: Only the user's
W: The agent's own, and the user's
W: The agent's own, and those of all its users
E: There's no person behind such a run: the agent acts as itself. So it can use its own *credentials*, such as an API key that everyone shares, but nobody's personal account. That would take `owner={"type": "user"}`.
id: agent-owned-schedule-uses-the-agents-credentials
section: deploy
tags: deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: A declared schedule always runs as the agent itself, and never as one of its users.
A: True
E: Schedules in your project's files belong to the agent, so they run under its *service identity*, an account of its own. To act as a user, the agent can create a schedule at runtime, with that user as its owner.
id: declared-schedules-run-as-the-agent
section: deploy
tags: deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: Every Monday, a user wants a report from their own Notion account. Which schedule can do that?
A: One that the agent creates at runtime, with the user as its owner
W: One that the agent creates at runtime, with the agent as its owner
W: One that you declare in `schedules/`, with the user as its owner
W: One that you declare in `schedules/`, with the user's ID in its `prompt`
E: Each run has to act as the user, or it can't open their Notion. So the user has to own the schedule. A file in `schedules/` belongs to the agent, and a user's ID in the text gives no access.
id: schedule-for-a-users-own-account
section: deploy
tags: deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)
source: [Managed Agents: connections](https://docs.langchain.com/langsmith/python/managed-agents-connections)

Q: How does a tool create a schedule that runs only once?
A: It passes `at` instead of `cron`
W: It passes `date` instead of `cron`
W: It passes `once=True` with `cron`
W: It passes `new_thread=False` with `cron`
E: `at` is one point in time, such as `2027-03-01T09:00:00Z`, so the schedule runs just once. `cron` is a rule that repeats, such as every Monday at 9:00. `new_thread` only says in which conversation the run takes place.
id: one-time-schedule-uses-at
section: deploy
tags: deployment, tool-calling
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: Which operations does `runtime.schedules` have?
A: `create`
A: `list`
A: `get`
A: `update`
A: `delete`
W: `pause`
W: `run`
W: `search`
E: Tools use `runtime.schedules` to manage schedules. `list` returns the schedules of one owner, and `get` a single one. There's no `pause`, because that's an `update` with `{"paused": True}`.
id: operations-of-runtime-schedules
type: multiple_select
section: deploy
tags: deployment, tool-calling
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: Which operations of `runtime.schedules` can a user reach by talking to the agent?
A: Those that one of the agent's tools calls
W: All of them, as soon as the agent is deployed
W: Only `create` and `list`, until you allow more
W: None, because they only work in middleware
E: A user talks to the agent, and it acts through its *tools*, functions that you give it. Without a tool that deletes schedules, nobody can cancel one in the chat. The built-in `schedule_tools()` can create, list, update, and delete.
id: users-reach-schedules-through-tools
section: deploy
tags: deployment, tool-calling
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)

Q: By default, how many runtime schedules can an agent have at once?
A: 20 for each owner
W: 20 in total
W: 100 for each owner
W: 100 in total
E: An *owner* is one user, or the agent itself. So each user can have 20, no matter how many the others have. Paused schedules count too, but those in `schedules/` don't.
id: runtime-schedule-limit
section: deploy
tags: defaults, deployment
source: [Managed Agents: schedules](https://docs.langchain.com/langsmith/python/managed-agents-schedules)
