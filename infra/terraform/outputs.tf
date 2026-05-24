output "vpc_id" {
  value = module.vpc.vpc_id
}

output "db_endpoint" {
  value     = module.db.db_instance_endpoint
  sensitive = true
}

output "redis_endpoint" {
  value = aws_elasticache_replication_group.redis.primary_endpoint_address
}

output "s3_bucket" {
  value = aws_s3_bucket.files.bucket
}

output "ecr_api_url" {
  value = aws_ecr_repository.api.repository_url
}

output "ecr_web_url" {
  value = aws_ecr_repository.web.repository_url
}

output "ecr_pdf_url" {
  value = aws_ecr_repository.pdf_worker.repository_url
}

output "ecs_cluster_name" {
  value = aws_ecs_cluster.main.name
}
