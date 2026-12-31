# The AWS setup, in Terraform

Everything the live site needs in AWS is written here and created from here. [plan/spec/architecture.md](../plan/spec/architecture.md), "Hosting", explains why it looks like this.

A visit to https://langchain-quiz.com goes through Route 53, then API Gateway (an HTTP API with a custom domain and an ACM certificate), then the Lambda function's `live` alias. The function runs the image from the root `Dockerfile`, with uvicorn behind the Lambda Web Adapter. When it starts, it reads its secrets from Parameter Store. The database is on Neon, outside AWS.

Everything is in `us-east-2`, the only region the AWS account allows for this kind of work.

## What's here

| File | What it creates |
|---|---|
| `versions.tf` | The Terraform and AWS provider versions, the region, and the tag `project = langchain-quiz` on everything |
| `backend.tf` | Where the state is kept: in S3, with a lock file |
| `variables.tf` | The domain, and the GitHub repository that may deploy |
| `ecr.tf` | The image repository `langchain-quiz`. Tags can't be reused, the 10 newest images are kept, and Lambda may pull |
| `lambda.tf` | The log group (kept 30 days), the app's role, the function and its `live` alias |
| `api.tf` | The certificate, API Gateway with its request limit, the custom domain and its DNS record |
| `dns.tf` | The Route 53 zone for the domain |
| `github.tf` | GitHub's OIDC provider, and the role GitHub Actions deploys with (4D) |
| `outputs.tf` | Values used elsewhere: the name servers, the repository's address, the deploy role |
| `.terraform.lock.hcl` | The exact provider version and its checksums. It's committed, and `make infra-init args="-upgrade"` updates it |

## Made outside Terraform, on purpose

- **The state bucket**, `langchain-quiz-tfstate-<account id>`. Terraform can't create the bucket that holds its own state, so it was made once with the AWS CLI. It's versioned and encrypted, with public access blocked.
- **The role Terraform runs as**, `langchain-quiz-terraform`. ACM refuses to work for the project's own sign-in (`AccountFullAccessRole`), but works for an ordinary role. So the Makefile runs Terraform as this role. It has `AdministratorAccess`, and only that sign-in may switch to it. Like the bucket, it was made once with the AWS CLI, so that a mistake in Terraform can't lock Terraform out. Your `~/.aws/config` needs two profiles for it. The first switches from your sign-in to the role. Terraform's AWS provider can't do that switch from an `aws login` sign-in, so the second profile, which the Makefile uses, asks the AWS CLI for the role's credentials:
  ```ini
  [profile langchain-quiz-terraform-role]
  role_arn = arn:aws:iam::<account id>:role/langchain-quiz-terraform
  source_profile = langchain-quiz
  region = us-east-2

  [profile langchain-quiz-terraform]
  credential_process = aws configure export-credentials --profile langchain-quiz-terraform-role --format process
  region = us-east-2
  ```
- **The secrets**, in Parameter Store: `/langchain-quiz/production/` for the app, with the four `WORKOS_…` values for signing in, and `/langchain-quiz/deploy/` for deploys: the database's address, the Honeycomb key for the deploy markers (`HONEYCOMB_MARKER_KEY`), and what the nightly copy of the database needs from Neon (6P): a key for this one project (`NEON_API_KEY`) and the project's ID (`NEON_PROJECT_ID`). They were put there with the AWS CLI. Terraform only grants access to them, by name.
- **WorkOS and GitHub, for signing in** (6A). The WorkOS account has two environments that share nothing: Staging for development, and Production for the live site. Each has its addresses and its ways to sign in. Only Production also has the lifetime of a session and the look of the sign-in page ([sign-in.md](../plan/spec/sign-in.md)). The OAuth app at GitHub has the site's name and belongs to the owner's account. Only WorkOS has its secret.
- **The name servers at Network Solutions**, where the domain is registered. They point at the zone in `dns.tf` (the output `name_servers`).
- **Images and releases.** Deploys push images and move the `live` alias (4D). Terraform ignores those two settings (`ignore_changes` in `lambda.tf`). Otherwise the next apply would put an old version of the site back. The first image was pushed by hand. `data.aws_ecr_image.first` picks the newest image when the function is created, so the repository must hold an image before then.

## Never put a secret in these files

That means not in a `.tf` file, not in a variable's default, and not in a `-var` option. The `.tf` files are public on GitHub. Whatever Terraform is given also ends up in its state, as plain JSON in S3. The app reads its secrets from Parameter Store when it starts instead. The account ID is worked out when Terraform runs: by `data.aws_caller_identity` in the `.tf` files, and by the Makefile for the bucket's name.

## How to change something

Sign in first, in your own terminal: `aws login --profile langchain-quiz`. The `make` commands below switch from that sign-in to the role `langchain-quiz-terraform`, and run Terraform as it. From the repository's root:

1. `make infra-init`, once per clone. It connects Terraform to its state in S3. After raising a version in `versions.tf`, run `make infra-init args="-upgrade"`, which also updates `.terraform.lock.hcl`.
2. Edit the `.tf` files. In `infra/`, `terraform fmt` and `terraform validate` catch most mistakes.
3. `make infra-plan` shows what would change in AWS, and saves exactly that as `infra/reviewed.tfplan`. Read the summary line first. Anything to destroy, or to replace (`-/+`), deserves a second look. To work on one resource only: `make infra-plan args="-target=aws_ecr_repository.app"`.
4. `make infra-apply` applies the saved plan without asking again, and changes nothing else. If Terraform's state changed after the plan was made, for example because of another apply, Terraform refuses, and you plan again.

After an apply, `make infra-plan` should report no changes. If it shows changes that nobody made in Terraform, someone changed something in the console. Either change it back, or write the change in the `.tf` files.

## How to take it all down

1. In `ecr.tf`, add `force_delete = true` to `aws_ecr_repository.app`, then plan and apply. Without it, AWS refuses to delete a repository that still holds images.
2. Run `make infra-plan args="-destroy"`. Check that the summary only has things "to destroy", then run `make infra-apply`.
3. Delete what was made outside Terraform, if you want everything gone. That's the Parameter Store parameters (`aws ssm delete-parameters`), the state bucket, which must be emptied first, old versions included, and the role `langchain-quiz-terraform`, whose policy must be detached first. The WorkOS team, with all its users, and the OAuth app at GitHub go too. At Network Solutions, put their own name servers back, or the domain stops working.

The hosted zone is the only fixed cost, about $0.50 a month. Everything else is charged per use.
