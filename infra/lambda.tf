# The app itself: one Lambda function that runs the container image from ECR.

# Lambda writes the app's output here. Made before the function, because otherwise Lambda
# creates this group itself, and keeps its logs forever.
resource "aws_cloudwatch_log_group" "app" {
  name              = "/aws/lambda/langchain-quiz"
  retention_in_days = 30
}

# The role the app runs as: what the app's own code may do in AWS.

data "aws_iam_policy_document" "lambda_assumes_role" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "app" {
  name               = "langchain-quiz-app"
  assume_role_policy = data.aws_iam_policy_document.lambda_assumes_role.json
}

# AWS's own policy for writing logs to CloudWatch, and nothing else.
resource "aws_iam_role_policy_attachment" "app_logs" {
  role       = aws_iam_role.app.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

# Read the app's secrets at startup (backend/bootstrap/settings.py), and only those:
# not the deploy's, under /langchain-quiz/deploy/.
data "aws_iam_policy_document" "app_reads_its_secrets" {
  statement {
    actions = ["ssm:GetParametersByPath"]
    resources = [
      "arn:aws:ssm:us-east-2:${data.aws_caller_identity.current.account_id}:parameter/langchain-quiz/production",
      "arn:aws:ssm:us-east-2:${data.aws_caller_identity.current.account_id}:parameter/langchain-quiz/production/*",
    ]
  }
}

resource "aws_iam_role_policy" "app_secrets" {
  name   = "read-its-secrets"
  role   = aws_iam_role.app.id
  policy = data.aws_iam_policy_document.app_reads_its_secrets.json
}

# The newest image in ECR, pushed by hand before the first apply (infra/README.md).
# Only used when the function is created: after that, deploys choose the image (4D).
data "aws_ecr_image" "first" {
  repository_name = aws_ecr_repository.app.name
  most_recent     = true
}

resource "aws_lambda_function" "app" {
  function_name = "langchain-quiz"
  role          = aws_iam_role.app.arn
  package_type  = "Image"
  # By tag, not by digest: 4D reads which commit is live from the tag.
  image_uri     = "${aws_ecr_repository.app.repository_url}:${data.aws_ecr_image.first.image_tags[0]}"
  architectures = ["arm64"]
  memory_size   = 1024
  timeout       = 29 # API Gateway gives up after 30 seconds.

  # Each apply that changes the function also saves it as a new numbered version.
  publish = true

  environment {
    variables = {
      PARAMETER_STORE_PATH        = "/langchain-quiz/production/"
      OTEL_EXPORTER_OTLP_ENDPOINT = "https://api.honeycomb.io"
    }
  }

  depends_on = [
    aws_cloudwatch_log_group.app,
    aws_iam_role_policy_attachment.app_logs,
  ]

  # Deploys change the image outside Terraform (4D). Without this, the next apply would put
  # back the first image, and so an old version of the site.
  lifecycle {
    ignore_changes = [image_uri]
  }
}

# What visitors reach: API Gateway calls this alias, never the function directly. A deploy or a
# rollback only moves the alias to another version.
resource "aws_lambda_alias" "live" {
  name             = "live"
  function_name    = aws_lambda_function.app.function_name
  function_version = aws_lambda_function.app.version

  lifecycle {
    ignore_changes = [function_version]
  }
}
