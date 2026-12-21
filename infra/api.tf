# The front door: https://<domain> → API Gateway → the function's `live` alias.

# The HTTPS certificate, from AWS Certificate Manager (free). ACM proves that we control the
# domain by asking for a DNS record, which Terraform creates in our zone.
resource "aws_acm_certificate" "site" {
  domain_name       = var.domain
  validation_method = "DNS"

  # A replacement certificate must exist before the old one goes, or the site would be
  # without HTTPS in between.
  lifecycle {
    create_before_destroy = true
  }
}

# One record per name on the certificate. There is one name, but ACM gives the records as a
# list, so for_each makes a record for each.
resource "aws_route53_record" "certificate_validation" {
  for_each = {
    for option in aws_acm_certificate.site.domain_validation_options : option.domain_name => option
  }

  zone_id         = aws_route53_zone.site.zone_id
  name            = each.value.resource_record_name
  type            = each.value.resource_record_type
  records         = [each.value.resource_record_value]
  ttl             = 300
  allow_overwrite = true
}

# Waits until ACM has seen the records and issued the certificate. This can take minutes.
resource "aws_acm_certificate_validation" "site" {
  certificate_arn         = aws_acm_certificate.site.arn
  validation_record_fqdns = [for record in aws_route53_record.certificate_validation : record.fqdn]
}

resource "aws_apigatewayv2_api" "site" {
  name          = "langchain-quiz"
  protocol_type = "HTTP"

  # Only the custom domain reaches the app, not API Gateway's own execute-api address.
  disable_execute_api_endpoint = true
}

# Sends every request to the alias, in API Gateway's newer event format, which the Lambda Web
# Adapter turns back into a normal HTTP request for uvicorn.
resource "aws_apigatewayv2_integration" "app" {
  api_id                 = aws_apigatewayv2_api.site.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_alias.live.invoke_arn
  payload_format_version = "2.0"
}

# One catch-all route: the app decides what each path means.
resource "aws_apigatewayv2_route" "everything" {
  api_id    = aws_apigatewayv2_api.site.id
  route_key = "$default"
  target    = "integrations/${aws_apigatewayv2_integration.app.id}"
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.site.id
  name        = "$default"
  auto_deploy = true

  # Keeps costs bounded: more than this, and visitors get a 429 instead of reaching Lambda.
  default_route_settings {
    throttling_rate_limit  = 20
    throttling_burst_limit = 40
  }

  # No access_log_settings: an access log would record visitors' IP addresses.
}

# Lets API Gateway call the function, but only through the `live` alias and only from this API.
resource "aws_lambda_permission" "api_calls_app" {
  statement_id  = "AllowApiGateway"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.app.function_name
  qualifier     = aws_lambda_alias.live.name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.site.execution_arn}/*"
}

resource "aws_apigatewayv2_domain_name" "site" {
  domain_name = var.domain

  domain_name_configuration {
    certificate_arn = aws_acm_certificate_validation.site.certificate_arn
    endpoint_type   = "REGIONAL"
    security_policy = "TLS_1_2"
  }
}

resource "aws_apigatewayv2_api_mapping" "site" {
  api_id      = aws_apigatewayv2_api.site.id
  domain_name = aws_apigatewayv2_domain_name.site.id
  stage       = aws_apigatewayv2_stage.default.id
}

# The domain itself points at API Gateway. An alias record is Route 53's own kind of record,
# which follows API Gateway's address even if it changes, and costs nothing per query.
resource "aws_route53_record" "site" {
  zone_id = aws_route53_zone.site.zone_id
  name    = var.domain
  type    = "A"

  alias {
    name                   = aws_apigatewayv2_domain_name.site.domain_name_configuration[0].target_domain_name
    zone_id                = aws_apigatewayv2_domain_name.site.domain_name_configuration[0].hosted_zone_id
    evaluate_target_health = false
  }
}
