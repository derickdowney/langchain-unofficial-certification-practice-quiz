variable "domain" {
  description = "The site's domain name. It appears nowhere else, so changing the name is a one-line job."
  type        = string
  default     = "langchain-quiz.com"
}

# The GitHub repository that may deploy (github.tf). The ID numbers are public:
# curl -s https://api.github.com/repos/<owner>/<repository> shows them as owner.id and id.
variable "github_owner" {
  type    = string
  default = "derickdowney"
}

variable "github_owner_id" {
  type    = number
  default = 126332037
}

variable "github_repository" {
  type    = string
  default = "langchain-unofficial-certification-practice-quiz"
}

variable "github_repository_id" {
  type    = number
  default = 1493815784
}
