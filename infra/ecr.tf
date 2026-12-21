# The container registry that holds the app's images (built from the root Dockerfile).

# Who Terraform is running as. Gives the account ID without writing it in this repository.
data "aws_caller_identity" "current" {}

resource "aws_ecr_repository" "app" {
  name = "langchain-quiz"

  # A tag is a commit SHA (4D), so it must always mean the same image.
  image_tag_mutability = "IMMUTABLE"

  # Free basic scan for known vulnerabilities, shown in the console after each push.
  image_scanning_configuration {
    scan_on_push = true
  }
}

# Keep the 10 newest images. A Lambda version stops working once its image is deleted,
# so this is also how far back a rollback can go.
resource "aws_ecr_lifecycle_policy" "app" {
  repository = aws_ecr_repository.app.name

  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep the 10 newest images"
      selection = {
        tagStatus   = "any"
        countType   = "imageCountMoreThan"
        countNumber = 10
      }
      action = { type = "expire" }
    }]
  })
}

# Lets the Lambda service pull images, but only for functions in this account and region.
data "aws_iam_policy_document" "lambda_pulls_images" {
  statement {
    sid     = "LambdaPullsImages"
    actions = ["ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }

    condition {
      test     = "StringLike"
      variable = "aws:sourceArn"
      values   = ["arn:aws:lambda:us-east-2:${data.aws_caller_identity.current.account_id}:function:*"]
    }
  }
}

resource "aws_ecr_repository_policy" "app" {
  repository = aws_ecr_repository.app.name
  policy     = data.aws_iam_policy_document.lambda_pulls_images.json
}
