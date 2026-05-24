terraform {
  required_version = ">= 1.7.0"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.60" }
  }
  backend "s3" {
    bucket         = "quotemate-tfstate"
    key            = "prod/terraform.tfstate"
    region         = "us-east-1"
    dynamodb_table = "quotemate-tflock"
    encrypt        = true
  }
}

provider "aws" {
  region = var.aws_region
  default_tags {
    tags = {
      Project = "QuoteMate"
      Env     = var.env
    }
  }
}

# ─── Networking ────────────────────────────────────────────
module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 5.13"

  name                 = "${local.name}-vpc"
  cidr                 = "10.20.0.0/16"
  azs                  = data.aws_availability_zones.available.names
  private_subnets      = ["10.20.1.0/24", "10.20.2.0/24", "10.20.3.0/24"]
  public_subnets       = ["10.20.101.0/24", "10.20.102.0/24", "10.20.103.0/24"]
  database_subnets     = ["10.20.201.0/24", "10.20.202.0/24", "10.20.203.0/24"]
  enable_nat_gateway   = true
  single_nat_gateway   = var.env != "prod"
  enable_dns_hostnames = true
}

# ─── Postgres (RDS) ────────────────────────────────────────
module "db" {
  source  = "terraform-aws-modules/rds/aws"
  version = "~> 6.7"

  identifier = "${local.name}-pg"
  engine     = "postgres"
  engine_version = "16.4"
  family     = "postgres16"
  major_engine_version = "16"
  instance_class = var.db_instance_class

  allocated_storage     = 50
  max_allocated_storage = 500
  db_name               = "quotemate"
  username              = "quotemate"
  manage_master_user_password = true
  publicly_accessible   = false

  multi_az               = var.env == "prod"
  db_subnet_group_name   = module.vpc.database_subnet_group_name
  vpc_security_group_ids = [aws_security_group.db.id]

  backup_retention_period = 14
  deletion_protection     = var.env == "prod"
  performance_insights_enabled = true
  parameters = [{
    name  = "rds.force_ssl"
    value = "1"
  }]
}

# ─── ElastiCache (Redis) ───────────────────────────────────
resource "aws_elasticache_replication_group" "redis" {
  replication_group_id       = "${local.name}-redis"
  description                = "QuoteMate Redis (BullMQ + cache)"
  engine                     = "redis"
  engine_version             = "7.1"
  node_type                  = var.redis_node_type
  parameter_group_name       = "default.redis7"
  port                       = 6379
  num_cache_clusters         = var.env == "prod" ? 2 : 1
  automatic_failover_enabled = var.env == "prod"
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  subnet_group_name          = aws_elasticache_subnet_group.redis.name
  security_group_ids         = [aws_security_group.redis.id]
}

resource "aws_elasticache_subnet_group" "redis" {
  name       = "${local.name}-redis-sn"
  subnet_ids = module.vpc.private_subnets
}

# ─── S3 (files) ────────────────────────────────────────────
resource "aws_s3_bucket" "files" {
  bucket = "${local.name}-files"
}
resource "aws_s3_bucket_server_side_encryption_configuration" "files" {
  bucket = aws_s3_bucket.files.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}
resource "aws_s3_bucket_public_access_block" "files" {
  bucket                  = aws_s3_bucket.files.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
resource "aws_s3_bucket_cors_configuration" "files" {
  bucket = aws_s3_bucket.files.id
  cors_rule {
    allowed_origins = var.cors_origins
    allowed_methods = ["GET", "PUT", "POST"]
    allowed_headers = ["*"]
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

# ─── ECR repositories ──────────────────────────────────────
resource "aws_ecr_repository" "api" {
  name = "${local.name}/api"
  image_scanning_configuration { scan_on_push = true }
}
resource "aws_ecr_repository" "web" {
  name = "${local.name}/web"
  image_scanning_configuration { scan_on_push = true }
}
resource "aws_ecr_repository" "pdf_worker" {
  name = "${local.name}/pdf-worker"
  image_scanning_configuration { scan_on_push = true }
}

# ─── ECS cluster ───────────────────────────────────────────
resource "aws_ecs_cluster" "main" {
  name = "${local.name}-cluster"
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

# Real task definitions, ALB, listeners, target groups, and services are
# scaffolded in `services.tf` in companion files. They reference the
# repositories above by their `arn` and `repository_url` outputs.

# ─── Locals & data ─────────────────────────────────────────
locals { name = "quotemate-${var.env}" }
data "aws_availability_zones" "available" {}
