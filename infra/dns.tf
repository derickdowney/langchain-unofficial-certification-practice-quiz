# The DNS zone for the domain. The domain stays registered at Network Solutions: only its
# name servers point here (infra/README.md).
resource "aws_route53_zone" "site" {
  name = var.domain
}
