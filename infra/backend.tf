# Terraform keeps its state in S3. The bucket was made once with the AWS CLI (infra/README.md),
# because Terraform can't create the bucket that holds its own state.
#
# The bucket's name contains the account ID, which stays out of this public repository:
# `make infra-init` passes it in with -backend-config.
terraform {
  backend "s3" {
    key          = "langchain-quiz.tfstate"
    region       = "us-east-2"
    encrypt      = true
    use_lockfile = true
  }
}
