# Lets GitHub Actions deploy (4D) without any AWS key stored in GitHub. Each job gets a
# short-lived token from GitHub, which AWS trusts through OpenID Connect (OIDC).

resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
  # No thumbprint: AWS checks GitHub's certificate itself.
}

# Who may use the deploy role: only jobs of this repository that use its GitHub environment
# `production`. Repositories created after July 15, 2026 have a subject with their ID numbers
# in it, so that a deleted and recreated repository of the same name isn't trusted.
data "aws_iam_policy_document" "github_assumes_deploy_role" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values = [
        "repo:${var.github_owner}@${var.github_owner_id}/${var.github_repository}@${var.github_repository_id}:environment:production",
      ]
    }
  }
}

resource "aws_iam_role" "deploy" {
  name                 = "langchain-quiz-deploy"
  assume_role_policy   = data.aws_iam_policy_document.github_assumes_deploy_role.json
  max_session_duration = 3600
}

# What a deploy may do: push images, release and roll back the function, and read the deploy's
# database address. It can't read the app's secrets, or change anything else.
data "aws_iam_policy_document" "deploy_may" {
  statement {
    sid       = "SignInToEcr"
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"] # This action can't be limited to one repository.
  }

  statement {
    sid = "PushImages"
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:BatchGetImage",
      "ecr:CompleteLayerUpload",
      "ecr:DescribeImages",
      "ecr:GetDownloadUrlForLayer",
      "ecr:InitiateLayerUpload",
      "ecr:PutImage",
      "ecr:UploadLayerPart",
    ]
    resources = [aws_ecr_repository.app.arn]
  }

  statement {
    sid = "ReleaseAndRollBack"
    actions = [
      "lambda:GetAlias",
      "lambda:GetFunction",
      "lambda:GetFunctionConfiguration",
      "lambda:InvokeFunction",
      "lambda:ListVersionsByFunction",
      "lambda:PublishVersion",
      "lambda:UpdateAlias",
      "lambda:UpdateFunctionCode",
    ]
    # The function, and each of its versions and aliases (`langchain-quiz:7`, `langchain-quiz:live`).
    resources = [aws_lambda_function.app.arn, "${aws_lambda_function.app.arn}:*"]
  }

  statement {
    sid       = "ReadDeploySecrets"
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:us-east-2:${data.aws_caller_identity.current.account_id}:parameter/langchain-quiz/deploy/*"]
  }
}

resource "aws_iam_role_policy" "deploy" {
  name   = "deploy"
  role   = aws_iam_role.deploy.id
  policy = data.aws_iam_policy_document.deploy_may.json
}
