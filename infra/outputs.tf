output "name_servers" {
  description = "Set these at the domain's registrar, in place of its own name servers."
  value       = aws_route53_zone.site.name_servers
}

output "ecr_repository_url" {
  description = "Where to push the app's images. Tag each one with the full commit SHA."
  value       = aws_ecr_repository.app.repository_url
}

output "deploy_role_arn" {
  description = "For GitHub: the production environment's variable AWS_DEPLOY_ROLE (4D)."
  value       = aws_iam_role.deploy.arn
}

output "site_url" {
  value = "https://${var.domain}"
}
