# AWS, in Terraform

[README.md](README.md) explains what is here, what was made by hand, and how to change something. [architecture.md](../plan/spec/architecture.md), "Hosting", says why it looks like this.

- **The owner runs every `aws`, `terraform` and `make infra-…` command,** in their own terminal, and reads the plan before applying it. You write the `.tf` files, in small pieces, and explain them. `terraform fmt` and `terraform validate` are fine to run.
- **Never apply or destroy anything** without showing the owner the plan and getting a yes. It changes real things that cost money.
- **No secret goes in a `.tf` file, a variable or an option.** These files are public, and Terraform would also save it in its state.
- **The account number stays out of git and out of logs.** Terraform and the Makefile work it out.
- **The account allows only `us-east-2`.**
- **Deploys change the function's image and its `live` alias,** not Terraform (`ignore_changes` in `lambda.tf`).
