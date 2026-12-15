#!/usr/bin/env bash
# Build and push Ledgerline images to Amazon ECR.
# Uses the AWS CLI credential chain — never embedded keys.
set -euo pipefail

: "${AWS_ACCOUNT_ID:?set AWS_ACCOUNT_ID}"
: "${AWS_REGION:=us-east-1}"
: "${ECR_API:=ledgerline-api}"
: "${ECR_WEB:=ledgerline-web}"
SHA="$(git rev-parse --short HEAD)"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

aws ecr get-login-password --region "$AWS_REGION" \
  | docker login --username AWS --password-stdin "$REGISTRY"

aws ecr describe-repositories --repository-names "$ECR_API" >/dev/null 2>&1 \
  || aws ecr create-repository --repository-name "$ECR_API" --region "$AWS_REGION" >/dev/null
aws ecr describe-repositories --repository-names "$ECR_WEB" >/dev/null 2>&1 \
  || aws ecr create-repository --repository-name "$ECR_WEB" --region "$AWS_REGION" >/dev/null

echo "building API image (${SHA})"
docker build -f "$ROOT/docker/Dockerfile.api" -t "$REGISTRY/$ECR_API:$SHA" -t "$REGISTRY/$ECR_API:latest" "$ROOT"

echo "building WEB image (${SHA})"
docker build -f "$ROOT/docker/Dockerfile.web" -t "$REGISTRY/$ECR_WEB:$SHA" -t "$REGISTRY/$ECR_WEB:latest" "$ROOT"

docker push "$REGISTRY/$ECR_API:$SHA" && docker push "$REGISTRY/$ECR_API:latest"
docker push "$REGISTRY/$ECR_WEB:$SHA" && docker push "$REGISTRY/$ECR_WEB:latest"

echo "pushed:"
echo "  $REGISTRY/$ECR_API:$SHA"
echo "  $REGISTRY/$ECR_WEB:$SHA"
