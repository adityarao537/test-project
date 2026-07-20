# Hello Platform demo

A deliberately small full-stack repository that demonstrates a frontend, API, persistent database, OCI images, Kubernetes deployment, and CI without hiding the important seams. It does not use Docker Compose.

## What it demonstrates

- **Frontend hello:** React renders “Hello World from the frontend”.
- **Backend hello:** `GET /api/hello` returns “Hello World from the backend API”.
- **Database hello:** the same response reads “Hello World from the database” from SQLite.
- **CRUD flow:** the page reads and updates a single message through `GET` and `PUT /api/message`. The value is stored in SQLite and survives container recreation.

## Pragmatic choices

| Capability | Choice | Why |
| --- | --- | --- |
| Web UI | React + Vite, served by nginx | Familiar component model, quick builds, and a small production web server. |
| API | Fastify on Node.js 24 LTS | Small surface area, built-in validation support, and fast in-process API tests on the active LTS runtime. |
| Storage | Node's built-in SQLite API | Real durable storage with no extra service or native npm dependency for a demo. |
| Local runtime | kind backed by Podman | Runs the actual Deployments, Services, probes, policies, and PVC used in Kubernetes. |
| Deployment | Kubernetes + Kustomize | A reusable base and environment overlays without introducing a Helm dependency for a small application. |
| CI | GitHub Actions | Tests, audits dependencies, builds both images with Podman, and validates rendered manifests. |

Node's `node:sqlite` API is a release candidate in Node 24, which is acceptable for this demo. A production service should use a stable database client and managed database appropriate to its availability needs.

## Run Kubernetes locally with Podman

Prerequisites: Podman, [kind](https://kind.sigs.k8s.io/), kubectl, and Make. kind supports Podman as its node provider, so this is a real Kubernetes control plane rather than a Compose translation.

```bash
make up
make port-forward
```

Open <http://localhost:8080>. The second command holds a foreground port-forward; use a separate terminal. Inspect the deployment with `make status`, and remove the local cluster with `make down`.

`make up` performs four explicit platform steps: creates a kind cluster using Podman, builds OCI images with Podman, exports and loads those images into the cluster, and applies the local Kustomize overlay. The archive step avoids host-image lookup problems between kind and Podman Machine on macOS. You can also invoke `make cluster`, `make images`, `make load`, and `make deploy` separately while troubleshooting.

Quick API checks:

```bash
curl http://localhost:8080/api/hello
curl http://localhost:8080/api/message
curl -X PUT http://localhost:8080/api/message \
  -H 'content-type: application/json' \
  -d '{"text":"Hello from curl"}'
```

## Run without containers

Requires Node.js 24.15 or newer.

```bash
npm ci
npm run start:backend
```

In a second terminal:

```bash
npm run dev:frontend
```

Open <http://localhost:5173>. Vite proxies `/api` to the API on port 3000. Local database data is written beneath `data/`, which is git-ignored.

## Repository map

```text
.
├── .github/workflows/ci.yml   # PR/push test and image-build pipeline
├── backend/
│   ├── src/app.js             # API routes, validation, schema, and SQLite queries
│   ├── src/server.js          # Process configuration and startup
│   ├── test/app.test.js       # API and CRUD tests
│   └── Containerfile          # Non-root backend image
├── frontend/
│   ├── src/                   # React UI and lightweight test
│   ├── nginx.conf             # Static serving and /api reverse proxy
│   └── Containerfile          # Vite build + nginx runtime image
├── k8s/
│   ├── base/                  # Deployments, Services, probes, PVC, policies, and config
│   └── overlays/              # Local images and production image/replica settings
└── Makefile                   # Podman + kind build, load, deploy, inspect, and teardown
```

## SDLC and engineering-practice map

This section connects the capabilities from the proposed Excalidraw SDLC/tooling view to concrete repository evidence. The diagram itself was not present in the initial repository, so the map uses the conventional flow represented by the requested capabilities.

| SDLC capability | Repository evidence |
| --- | --- |
| Plan and document | This README records scope, architecture choices, operation, and the Kubernetes path. |
| Source control and review | Git repository plus the `pull_request` CI trigger; Dependabot proposes npm and GitHub Actions updates for review. |
| Develop locally | Root npm workspaces provide consistent commands; Vite offers UI feedback and Node watch mode supports API iteration. |
| API contract and validation | Fastify route schemas in `backend/src/app.js` reject invalid update payloads and bound message length. |
| Automated test | Node's test runner exercises health/hello and CRUD behavior; Vitest verifies the required UI content. |
| Continuous integration | `.github/workflows/ci.yml` installs the lockfile, audits dependencies, runs tests, builds both images with Podman, and validates rendered resources against Kubernetes schemas with Kubeconform. |
| Build and package | Multi-stage frontend and least-privilege backend Containerfiles produce independently deployable images. |
| Configuration | A ConfigMap supplies non-secret backend configuration; image names and replica counts vary through Kustomize overlays. nginx reaches the backend through Kubernetes Service DNS. |
| Security baseline | Restricted Pod Security is enforced, containers run without privilege escalation or Linux capabilities, root filesystems are read-only, service-account tokens are not mounted, NetworkPolicies restrict traffic, and dependencies are audited. |
| Deploy and operate | Kubernetes Deployments, ClusterIP Services, probes, resource requests/limits, a PDB, topology spreading, and a PVC define the runtime. |
| Observe and improve | Fastify structured request logs and health status provide a minimal feedback loop. Production would add metrics, tracing, alerting, SLOs, and deployment telemetry. |

## Kubernetes design and production evolution

- **Replicas:** the stateless frontend starts with two replicas (three in the production overlay), topology spreading, and a PDB. The backend deliberately stays at one replica because SQLite is a single-node store.
- **Services and ingress:** both workloads have stable ClusterIP Services. Local access uses `kubectl port-forward`; production should add an Ingress or Gateway plus DNS and TLS appropriate to the target platform.
- **Persistent storage:** `backend-data` is a 1 Gi `ReadWriteOnce` PVC mounted at `/data`. Its dynamic StorageClass is supplied by the cluster. Backups, snapshots, retention, and restore testing belong in the production platform.
- **Secrets and configuration:** non-sensitive settings live in `backend-config`. This demo needs no credential, so it does not commit a fake Secret. Production database credentials should come from a Secret synchronized from an external secret manager, never from an image or Git plaintext.
- **Rolling updates:** the frontend uses `maxUnavailable: 0`, `maxSurge: 1`, and readiness gates. The SQLite backend uses `Recreate` to prevent two writers mounting the same RWO volume. Moving to managed PostgreSQL makes the API stateless and enables multiple replicas, rolling updates, an HPA, and PodDisruptionBudget.
- **Image delivery:** replace the placeholder GHCR organization and version in `k8s/overlays/production`. A delivery workflow should push immutable images, update a digest or signed tag, run policy/scanning gates, deploy, verify rollout health, and retain rollback history.

### Useful interview talking points

- Compose was removed, not translated. Local development exercises Kubernetes scheduling, DNS, probes, storage, rollout behavior, security context, and policy.
- Kustomize keeps environment differences small and reviewable. The base owns application intent; overlays own deploy-time variation.
- Resource requests influence scheduling; limits bound runaway containers. Startup, readiness, and liveness probes solve different lifecycle problems.
- SQLite is a conscious demo tradeoff. Claiming multiple backend replicas or rolling updates while sharing this database would be misleading.
- `NetworkPolicy` requires a CNI that enforces it. Manifests remain valid on kind, but production verification must confirm the chosen CNI actually enforces policy.

## Useful commands

```bash
npm test          # backend and frontend tests
npm run build     # production frontend build
make validate     # render and validate the local Kustomize overlay
make up           # build with Podman and deploy to local Kubernetes
make status       # inspect workloads, Services, and the PVC
```
