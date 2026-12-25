# One small host for Prometheus, Grafana and Loki. The app itself runs on Vercel.
terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.80" }
  }
}
provider "aws" { region = var.region }

variable "region" {
  type    = string
  default = "ap-southeast-2"
}
variable "admin_cidr" {
  type        = string
  description = "The only address range that may reach SSH, for example 203.0.113.7/32"
  validation {
    condition     = can(cidrhost(var.admin_cidr, 0)) && var.admin_cidr != "0.0.0.0/0"
    error_message = "Give a real range, not the whole internet."
  }
}
variable "ssh_public_key" { type = string }

data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"]
  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-arm64-server-*"]
  }
}
resource "aws_key_pair" "admin" {
  key_name   = "firstlight-admin"
  public_key = var.ssh_public_key
}
# Grafana is reached through an SSH tunnel, so only SSH is open.
resource "aws_security_group" "monitoring" {
  name        = "firstlight-monitoring"
  description = "SSH from the admin range only"
  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.admin_cidr]
  }
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}
resource "aws_instance" "monitoring" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = "t4g.small"
  key_name               = aws_key_pair.admin.key_name
  vpc_security_group_ids = [aws_security_group.monitoring.id]
  metadata_options { http_tokens = "required" }
  root_block_device {
    volume_size = 20
    encrypted   = true
  }
  tags = { Name = "firstlight-monitoring" }
}
output "host" { value = aws_instance.monitoring.public_ip }
