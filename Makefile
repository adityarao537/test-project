CLUSTER_NAME ?= hello-demo
IMAGE_TAG ?= dev
BACKEND_IMAGE := localhost/hello-backend:$(IMAGE_TAG)
FRONTEND_IMAGE := localhost/hello-frontend:$(IMAGE_TAG)
IMAGE_ARCHIVE ?= /tmp/hello-demo-images.tar

.PHONY: help cluster images load deploy up status port-forward test validate down

help:
	@echo "make up            Create a Podman-backed kind cluster and deploy"
	@echo "make port-forward  Expose the frontend at http://localhost:8080"
	@echo "make status        Show workloads, services, and storage"
	@echo "make test          Run application tests in containers"
	@echo "make validate      Render and client-validate Kubernetes resources"
	@echo "make down          Delete the local kind cluster"

cluster:
	@KIND_EXPERIMENTAL_PROVIDER=podman kind get clusters | grep -qx '$(CLUSTER_NAME)' || \
		KIND_EXPERIMENTAL_PROVIDER=podman kind create cluster --name $(CLUSTER_NAME) --wait 120s

images:
	podman build -f backend/Containerfile -t $(BACKEND_IMAGE) .
	podman build -f frontend/Containerfile -t $(FRONTEND_IMAGE) .

load: images
	podman save --format docker-archive -o $(IMAGE_ARCHIVE) \
		$(BACKEND_IMAGE) $(FRONTEND_IMAGE)
	KIND_EXPERIMENTAL_PROVIDER=podman kind load image-archive \
		$(IMAGE_ARCHIVE) --name $(CLUSTER_NAME)

deploy:
	kubectl apply -k k8s/overlays/local
	kubectl rollout status deployment/backend -n hello-demo --timeout=120s
	kubectl rollout status deployment/frontend -n hello-demo --timeout=120s

up: cluster load deploy

status:
	kubectl get deployments,pods,services,pvc -n hello-demo

port-forward:
	kubectl port-forward -n hello-demo service/frontend 8080:8080

test:
	podman build --target build -f frontend/Containerfile -t $(FRONTEND_IMAGE)-test .
	podman build -f backend/Containerfile -t $(BACKEND_IMAGE)-test .

validate:
	kubectl kustomize k8s/overlays/local | \
		podman run --rm -i ghcr.io/yannh/kubeconform@sha256:85dbef6b4b312b99133decc9c6fc9495e9fc5f92293d4ff3b7e1b30f5611823c \
		-strict -summary -kubernetes-version 1.36.0
	kubectl kustomize k8s/overlays/production | \
		podman run --rm -i ghcr.io/yannh/kubeconform@sha256:85dbef6b4b312b99133decc9c6fc9495e9fc5f92293d4ff3b7e1b30f5611823c \
		-strict -summary -kubernetes-version 1.36.0

down:
	KIND_EXPERIMENTAL_PROVIDER=podman kind delete cluster --name $(CLUSTER_NAME)
