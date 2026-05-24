variable "env" {
  description = "Environment slug — used to namespace resources (dev, staging, prod)."
  type        = string
  default     = "dev"
}

variable "aws_region" {
  description = "AWS region."
  type        = string
  default     = "us-east-1"
}

variable "db_instance_class" {
  description = "RDS instance class."
  type        = string
  default     = "db.t4g.medium"
}

variable "redis_node_type" {
  description = "ElastiCache node type."
  type        = string
  default     = "cache.t4g.small"
}

variable "cors_origins" {
  description = "Allowed CORS origins for the file bucket (presigned uploads)."
  type        = list(string)
  default     = ["https://app.quotemate.app"]
}
