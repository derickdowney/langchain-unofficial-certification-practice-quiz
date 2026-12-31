# Every command of this project. The text after ## is what `make help` shows.
#
# .claude/settings.json lists the harmless ones, which an agent may run without asking the owner. It names
# whole commands, because `make check *` would allow `make check infra-apply` too.
#
# This must work with GNU Make 3.81, the version of macOS. It runs each line of a recipe in a shell of its
# own, so every line starts with its own `cd`. It ignores newer features such as .ONESHELL without an error.
.PHONY: check help setup tasks task check-docs check-backend check-frontend check-content import-questions fmt \
	db-up db-down db-reset migrate migration dev-backend dev-frontend dev-workos e2e image run-image \
	infra-init infra-plan infra-apply

check: check-docs check-backend check-frontend check-content ## Every check except the end-to-end tests

help: ## This list
	@awk -F ':.*## ' '/^[a-z0-9-]+:.*## / { printf "make %-17s %s\n", $$1, $$2 }' Makefile

# npm ci and not npm install, which could change package-lock.json.
setup: ## Once per checkout: the env files, all packages and Postgres. Needs Docker, uv and Node 26
	test -e backend/.env || cp backend/.env.example backend/.env
	test -e frontend/.env.local || cp frontend/.env.example frontend/.env.local
	cd backend && uv sync
	cd frontend && npm ci
	$(MAKE) db-up

tasks: ## The open tasks, and which of them can start
	@cd backend && uv run python ../plan/plan.py tasks

task: ## One task, to start on: make task key=5AJ. Without a key, the next one that can start
	@cd backend && uv run python ../plan/plan.py task $(key)

check-docs: ## Part of check: the documents are short enough, and name nothing that is gone
	cd backend && uv run ruff check --config pyproject.toml ../plan/*.py
	cd backend && uv run ruff format --check --config pyproject.toml ../plan/*.py
	cd backend && uv run pytest -q -p randomly -c pyproject.toml ../plan
	cd backend && uv run python ../plan/plan.py check

check-backend: ## Part of check: lint, formatting, types and tests. Needs Postgres (make db-up)
	cd backend && uv run ruff check .
	cd backend && uv run ruff format --check .
	cd backend && uv run pyrefly check
	cd backend && uv run pytest -p randomly

check-frontend: ## Part of check: lint, formatting, types, tests and the build
	cd frontend && npm run lint
	cd frontend && npm run format:check
	cd frontend && npm run typecheck
	cd frontend && npm test
	cd frontend && npm run build

check-content: ## Part of check: the files in content/. Needs no database
	cd backend && uv run python -m bootstrap.cli import-questions --check

import-questions: ## Checks content/, then loads it into the development database
	cd backend && uv run python -m bootstrap.cli import-questions

# Not the whole plan/ folder: Ruff would also change the Python examples in the archived tasks.
fmt: ## Fixes the formatting, and what lint can fix by itself
	cd backend && uv run ruff check --fix --config pyproject.toml . ../plan/*.py
	cd backend && uv run ruff format --config pyproject.toml . ../plan/*.py
	cd frontend && npm run lint -- --fix
	cd frontend && npm run format

db-up: ## Starts Postgres in Docker
	docker compose up -d --wait db

db-down: ## Stops it, and keeps the data
	docker compose down

db-reset: ## Deletes ALL local database data (the pgdata volume), then starts a fresh Postgres
	docker compose down -v
	$(MAKE) db-up

migrate: ## Updates the development database to the newest schema
	cd backend && uv run alembic upgrade head

migration: ## Writes a migration from the changed models: make migration name="add questions table"
	cd backend && uv run alembic revision --autogenerate -m "$(name)"

# To sign in with the emulator (`make dev-workos`) and not with the WORKOS_ values in backend/.env:
# make dev-backend workos=emulator. These aren't secret: the emulator accepts nothing else.
EMULATOR = WORKOS_BASE_URL=http://localhost:4100 WORKOS_API_KEY=sk_test_default WORKOS_CLIENT_ID=client_emulator \
	WORKOS_COOKIE_PASSWORD=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
	WORKOS_REDIRECT_URI=http://localhost:5173/api/sign-in/callback

dev-backend: ## The API on http://localhost:8000. It reloads on change. Start it in the background
	cd backend && $(if $(filter emulator,$(workos)),$(EMULATOR)) uv run fastapi dev bootstrap/web.py --port 8000

dev-frontend: ## The app on http://localhost:5173, with /api from dev-backend. Start it in the background
	cd frontend && npm run dev

dev-workos: ## WorkOS's emulator on http://localhost:4100, to sign in without an account. Start it in the background
	cd frontend && WORKOS_EMULATE_DISABLE_UPDATE_CHECK=1 npx workos-emulate --port 4100 --interactive

# Chromium, which is what CI has. For Safari's engine: make e2e browser=webkit. The third one is firefox.
browser ?= chromium

# Two -c options, because DROP DATABASE can't run in the same transaction as another command.
e2e: ## The end-to-end tests, in a real browser. Needs Postgres. For one: make e2e args="-g 'its name'"
	docker compose exec -T db psql -U quiz -d quiz -c 'DROP DATABASE IF EXISTS quiz_e2e WITH (FORCE)' -c 'CREATE DATABASE quiz_e2e'
	cd frontend && npx playwright install $(browser) --only-shell
	cd frontend && npx playwright test --project=$(browser) $(args)

# The current commit is its version, even with uncommitted changes.
image: ## Builds the production image, langchain-quiz:latest, without the questions
	docker build --platform linux/arm64 --target app --build-arg APP_VERSION=$$(git rev-parse HEAD) -t langchain-quiz:latest .

# --read-only, because Lambda's disk is read-only too. `docker stop langchain-quiz-image` stops it.
run-image: ## That image on http://localhost:8080, with the development database. Start it in the background
	docker run --rm --read-only --name langchain-quiz-image -p 8080:8080 \
		-e APP_ENV=development \
		-e DATABASE_URL=postgresql+psycopg://quiz:quiz@host.docker.internal:5432/quiz \
		langchain-quiz:latest

# Terraform for the AWS setup (infra/README.md). Sign in first: aws login --profile langchain-quiz
# Terraform then runs as the role langchain-quiz-terraform, which that sign-in switches to,
# because ACM refuses the sign-in itself. The state bucket's name holds the account ID, worked
# out here so that it stays out of git.
AWS_PROFILE ?= langchain-quiz-terraform

# After raising a version in infra/versions.tf: make infra-init args="-upgrade"
infra-init: ## The owner only, once per clone: connects Terraform to its state in S3
	cd infra && AWS_PROFILE=$(AWS_PROFILE) terraform init -backend-config="bucket=langchain-quiz-tfstate-$$(aws sts get-caller-identity --profile $(AWS_PROFILE) --query Account --output text)" $(args)

# Saves the plan, so that infra-apply does exactly what you reviewed and nothing else.
# Extra options go in args, e.g. make infra-plan args="-target=aws_ecr_repository.app"
infra-plan: ## The owner only: shows what would change in AWS, and saves it for infra-apply
	cd infra && AWS_PROFILE=$(AWS_PROFILE) terraform plan -out=reviewed.tfplan $(args)

infra-apply: ## The owner only: changes AWS as the saved plan says, without asking again
	cd infra && AWS_PROFILE=$(AWS_PROFILE) terraform apply reviewed.tfplan
	rm -f infra/reviewed.tfplan
