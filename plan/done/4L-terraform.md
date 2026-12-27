# 4L: The AWS setup, in Terraform

**Needs:** 4B, 4C, 4M
**Implements:** plan/spec/architecture.md ("Hosting")
**Who:** agent, with several steps for the owner

## Goal
Everything the site needs in AWS is written down in `infra/` and created from there. When this is done, https://langchain-quiz.com runs the image from 4B, and GitHub has a role it can use to deploy (4D). Nothing is set up by clicking in the AWS console.

## Read first
- Completion notes of 4B, 4C and 4M
- plan/spec/architecture.md, "Hosting"
- plan/CONVENTIONS.md, "Secrets"

## Before you start
- `brew install hashicorp/tap/terraform` (1.17 when this was written). Homebrew's own `terraform` formula isn't kept up to date.
- The owner signs in with `aws login --profile langchain-quiz`, in their own terminal. If Terraform can't use that profile, add a second one whose `credential_process` is `aws configure export-credentials --profile langchain-quiz --format process`, as AWS's documentation suggests.
- **Never run `terraform apply` or `destroy` without showing the owner the plan and getting a yes.** These commands change real things that cost money.

## What to create, in `us-east-2`
A setup like this passed `terraform validate` with AWS provider 6.75 when this file was written. It has never been applied.

| Part | Settings that matter |
|---|---|
| **State** | An S3 bucket, `langchain-quiz-tfstate-<account id>`, made once with the AWS CLI: versioned, encrypted, no public access. The backend uses `use_lockfile = true`, so no DynamoDB table is needed |
| **ECR** | Repository `langchain-quiz` with immutable tags. Keep the last 10 images: a Lambda version stops working once its image is gone, so this is also how far back a rollback can go. A repository policy lets `lambda.amazonaws.com` pull |
| **Logs** | The group `/aws/lambda/langchain-quiz`, kept 30 days. Create it before the function, or Lambda makes one that never expires |
| **App role** | `AWSLambdaBasicExecutionRole`, plus `ssm:GetParametersByPath` on `/langchain-quiz/production` and what's below it, nothing else |
| **Lambda** | `langchain-quiz`: an image, `arm64`, 1024 MB, a 29-second timeout (API Gateway stops at 30), `publish = true`. Environment: `PARAMETER_STORE_PATH=/langchain-quiz/production/` and `OTEL_EXPORTER_OTLP_ENDPOINT=https://api.honeycomb.io` |
| **Alias** | `live`, which points at one published version. Deploys and rollbacks only move this alias |
| **API Gateway** | An HTTP API with one `$default` route to the **alias**, payload format 2.0. Its own `execute-api` address is turned off. The `$default` stage allows 20 requests a second and bursts of 40, which keeps costs bounded. Beyond that, visitors get a `429`. No access log, because it would hold IP addresses |
| **Permission** | API Gateway may invoke the function, with `qualifier` set to the alias |
| **Domain** | A Route 53 zone, a certificate checked through DNS, the API's custom domain, and an `A` alias record. The domain is the variable `domain`, default `langchain-quiz.com`, and appears nowhere else |
| **GitHub** | The OIDC provider `https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com`, no thumbprint. A role, `langchain-quiz-deploy` |
| **Deploy role may** | push to this ECR repository; read, update, publish and invoke this function and move its alias; `ssm:GetParameter` on `/langchain-quiz/deploy/*`. It can't read the app's secrets or change anything else |

Two settings are easy to get wrong:
- **Deploys change the image and the alias outside Terraform.** Add `lifecycle { ignore_changes = [image_uri] }` to the function and `ignore_changes = [function_version]` to the alias. Otherwise the next `apply` would put back an old version of the site.
- **The role's trust rule must match GitHub's subject exactly.** Repositories created after July 15, 2026 use a new format that includes ID numbers, and this repository's first commit is from December 2026. Most examples online show the old one. Expect `repo:<owner>@<owner id>/<repo>@<repo id>:environment:production`. GitHub's public API shows both IDs and the creation date: `curl -s https://api.github.com/repos/<owner>/<repo>`. Use `StringEquals`, with no wildcard.

## Steps
1. Write `infra/` (`main.tf`, or one file per part), and add `.terraform/` and `*.tfplan` to `.gitignore`. Commit `.terraform.lock.hcl`. Add Makefile targets `infra-init`, `infra-plan` and `infra-apply`, which work out the bucket's name from `aws sts get-caller-identity`, so that the account number isn't in the public repository.
2. Create the state bucket, with the owner's yes.
3. **First apply: only the ECR repository and the DNS zone** (`-target`). The rest can't work yet: Lambda needs an image that exists, and the certificate needs a working domain.
4. **Owner:** at Network Solutions, where the domain is registered, replace the name servers with the four that Terraform prints. Only the name servers change. The registration stays there. It can take a day: `dig +short NS langchain-quiz.com` shows when it's done.
5. Build and push the first image from the Mac. Its tag is the full commit SHA, which 4D relies on:
   ```bash
   docker buildx build --platform linux/arm64 --provenance=false --sbom=false --push --build-arg APP_VERSION=<sha> -t <repository url>:<sha> .
   ```
   Without the two `false` options, Docker adds extra records to the image and Lambda refuses it.
6. Run the migrations on Neon once, reading the direct address inside the command, as in 4C step 12. Otherwise the API has no tables until 4D.
7. **Second apply: everything.** Waiting for the certificate can take several minutes.
8. Write `infra/README.md`: what is here, how to plan and apply, that secrets never go in these files because they would end up in the state, and how to take it all down.
9. In plan/CONVENTIONS.md, add the three `make` commands.

## Out of scope
- Deploying from GitHub (4D), importing the questions (4E)
- `www.langchain-quiz.com`. Add it if someone asks.
- A CDN, a firewall, or anything in plan/spec/ecs-fargate.md

## Done when
- `terraform fmt -check` and `terraform validate` pass. `make infra-plan` reports no changes after the last apply.
- https://langchain-quiz.com shows the app with a valid certificate. The questions are missing until 4E, so the page says they couldn't be loaded.
- `curl -s https://langchain-quiz.com/api/health` answers `{"status":"ok","database":"ok"}`, also after 10 minutes without visits, when both Lambda and Neon have to start. Note how long that took.
- `curl -s --compressed -o /dev/null -D - https://langchain-quiz.com/` shows `content-encoding`. This is the first real test of the Lambda Web Adapter.
- The request from the health check is in Honeycomb's `production` environment within a few seconds, without another request after it. That shows 4M's flushing works. The owner looks, unless the Honeycomb tools are connected.
- The CloudWatch logs show no errors and no IP addresses.
- `git grep` finds neither the account number nor a secret in `infra/`.

## Completion notes
- How this task is done: Claude writes the Terraform and explains each file for the owner to review. The owner runs the `terraform`, `aws` and `docker` commands in their own terminal, and reads each plan before applying. `.personal-review.md` (git-ignored) lists the topics the owner wants to go over.
- Done: all steps. Terraform 1.17.3, AWS provider 6.75.0. The owner set the four AWS name servers at Network Solutions (the domain had no MX record). The image for commit `9a83a48` (107 MB) is in ECR, and Neon is migrated to `3defdfd4767b`. AWS has all 24 resources, among them the function with its `live` alias (version 1), API Gateway, the certificate, and GitHub's OIDC provider and deploy role. Step 7 took two applies: 18 resources on December 20, and on December 21 the 6 that wait for the certificate (the certificate, its DNS record, the wait for it, the custom domain, the API mapping and the `A` record).
- **The certificate.** ACM's `RequestCertificate` failed with `AccessDeniedException: Caller is not authorized to perform action in KMS`. So did importing a certificate, in `us-east-2` and in `us-east-1`. CloudTrail showed that ACM never called KMS, and IAM's authorization details for the session found nothing that denies KMS in `us-east-2`. On December 21 the owner imported a test certificate as an ordinary IAM role, and it worked. So ACM refuses only the projects sign-in, `AccountFullAccessRole`. The likely cause is the session policy that every such sign-in carries, which denies requests that lack the organization's ID. As the owner decided, Terraform now runs as the role `langchain-quiz-terraform`, made once with the CLI like the state bucket. It has `AdministratorAccess`, and only the owner's sign-in may switch to it. Terraform's AWS provider can't switch roles from an `aws login` sign-in by itself (`failed to load assume role …, of profile langchain-quiz, <nil>`). So the profile the Makefile uses asks the AWS CLI for the role's credentials, with `credential_process`. `infra/README.md` shows both profiles, and plan/spec/architecture.md now names the problem next to the region lock. Sections 8, 9 and 11 of `.personal-review.md` have the investigation and the fix. Its only lasting side effect: the AWS managed `aws/acm` keys exist in both regions, which is free.
- **Checked through the domain.** The certificate is from Amazon and valid until July 7, 2027. ACM renews it by itself for as long as its DNS record stays. `/api/health` answers `{"status":"ok","database":"ok"}`. `/` comes compressed: `br` for clients that ask for it, as browsers do, and `gzip` for `curl --compressed`. `make infra-plan` shows no changes, `make check` passes, and `git grep` finds neither the account number nor a secret. The logs have no errors, and no addresses but `0.0.0.0` and `127.0.0.1`. The owner's health check from 06:47:55 was in Honeycomb's `production` environment within seconds, and CloudWatch shows no other request in the minute after it, so 4M's flushing works.
- **Starting up.** Lambda's start takes 2.8 to 2.9 seconds. A health check that has to wake Neon takes 0.7 to 1.2 seconds in Lambda. After 11 minutes without visitors, the health check took 1.37 seconds from the Mac: bots had kept Lambda warm, so only Neon had to start. With both asleep it took 4.5 seconds, measured on December 20 by invoking the `live` alias directly. The very first start after the function was created took 29 seconds: the 10-second limit for starting ran out while Lambda read the new image, so Lambda started again inside the request. API Gateway gives up at 30 seconds, so 4D's direct invoke of each new version (its step 3.6) matters: that invoke takes the slow first start, not a visitor.
- **Bots found the site within minutes**, probably through the public logs that every certificate is published in. So far they only probe paths outside `/api`. Each such request takes 2 to 6 ms in Lambda and isn't traced, and the request limit caps how many get through. They make up API Gateway's `4xx` count. Its `5xx` count is the question bank's `503` until 4E: four per page view, because the frontend retries a failed query three times. Alerts in phase 7 need to allow for both. During the bots' bursts Lambda ran two copies at once, and nothing was throttled. The account allows 10 (`aws lambda get-account-settings`).
- `http://langchain-quiz.com` gets no answer at all, because API Gateway only takes HTTPS. Browsers try HTTPS first, and links use `https://`. A redirect would need a CDN, which is out of scope.
- For 4D: this minimal event works with `aws lambda invoke`, which 4D's step 4 asks to test: `{"version": "2.0", "routeKey": "$default", "rawPath": "/api/health", "rawQueryString": "", "headers": {"host": "langchain-quiz.com"}, "requestContext": {"http": {"method": "GET", "path": "/api/health", "protocol": "HTTP/1.1", "sourceIp": "203.0.113.1"}}, "isBase64Encoded": false}`. The function's `image_uri` has the commit as its tag, as 4D's step 3.3 expects. `terraform output -raw deploy_role_arn` gives `AWS_DEPLOY_ROLE`. `make infra-init` now takes `args`, like `make infra-plan`.