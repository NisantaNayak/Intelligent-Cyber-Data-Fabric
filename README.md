# Intelligent Cyber Data Fabric (ICDF)

An interactive architecture visualization that shows how enterprise security telemetry is collected, shaped, routed, stored, analyzed and governed using **Cribl**, an **AWS cyber data foundation** and an **agentic intelligence control plane**.

It is a communication tool for CISOs, enterprise architects, engineering leadership, FinOps and SOC managers. It is not a monitoring dashboard. Everything runs on simulated, fictional data, and no AWS, Cribl, Snowflake or SIEM connection is required.

---

## Quick start

Requires **Node.js 20.19+** (Node 22 or 24 recommended).

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check + production build into dist/
npm run preview   # serve the production build
```

Works in Visual Studio Code (open the folder, then use the integrated terminal) and in Visual Studio 2022 (File → Open → Folder, then run the npm scripts from the Terminal or Task Runner Explorer).

---

## What the app does

| Screen | Highlights |
|---|---|
| **Architecture Overview** | React Flow canvas with five layers: sources → Cribl → AWS data foundation → consumers, with the agentic control plane spanning underneath. Supports zoom, pan, fit, full screen, collapsible layers, expandable nodes (Cribl stages, source details, zones), real-time/batch/policy flow toggles, application and category filters, upstream/downstream dependency highlighting, reset, and PNG/SVG export. Selecting a node or edge opens a detail panel with responsibility, technology, inputs/outputs, volume, latency, AWS resources, classification, retention, illustrative cost, security considerations and downstream consumers. |
| **Live Data Flow** | Simulation engine with start, pause, restart, speed, source and category controls. Five scenarios: **A** CrowdStrike detection, **B** Palo Alto high-volume, **C** historical investigation with archive restore, **D** new source onboarding with human approval, **E** SIEM outage with persistent-queue growth, backpressure and recovery. Includes step timeline, throughput and queue charts, synthetic event stream and event log. |
| **Telemetry Registry** | Searchable, filterable, sortable inventory with all 16 fields. Selecting a row highlights that source's architecture path. |
| **Agentic Intelligence** | Eight agents with status, inputs, AWS resources and impact. The recommendation center shows evidence, proposed change, limitations, savings and detection dependencies, with a working approval workflow (Recommendation → Simulation → Validation → Human Approval → Deployment). AI recommendations and validated policies are visually distinct. |
| **Routing Policies** | Versioned policies with a draft → review → approved → deployed / rejected lifecycle, plus a rule simulator that shows destination volume and SIEM cost impact. Simulated changes can be saved as draft policies. |
| **Storage & Retention** | Adjustable lifecycle tiers (SIEM hot, S3 Standard, Standard-IA, Glacier IR, Glacier Flexible / Deep Archive), storage by data class (raw, normalized, curated, archived, quarantined), and an interactive restore-and-replay walkthrough. |
| **AWS Infrastructure** | Two views. The deployment view shows account boundaries (security tooling, data platform, analytics, archive, dev/test), the VPC with three AZs, Cribl worker groups, private endpoints, KMS, Secrets Manager, IAM, Lake Formation and CloudWatch. The logical view shows the architecture canvas. |
| **Cost & FinOps** | Live calculator (volume, compression, SIEM share, retention, growth, SIEM and Cribl price, agent optimization) comparing SIEM-centric, Cribl + AWS lake, Cribl + Security Lake and ICDF across year-1 cost and 3-year TCO. |
| **Integrations** | Connector catalog with simulated connection tests and the backend adapter each one maps to. |
| **Settings** | Theme, environment label, animation speed, optional components, data-source mode and model baseline. |

The header has an environment selector, live simulation status (click it to jump to the flow, or play/pause), a theme toggle and **presentation mode**, which hides navigation chrome and enters full screen.

---

## Key architecture principles shown

- **Cribl is not storage.** It collects, shapes, buffers (persistent queues) and routes. S3 is the system of record.
- **Destinations are not mutually exclusive.** Detection-critical events go to the SIEM *and* a raw copy goes to S3.
- **Three independent paths:** Hot (Cribl → SIEM → Torq, red), Warm (Cribl → S3 → SQS → Lambda/Glue → Athena, blue), Cold (Cribl → S3 → Glue → Iceberg → Snowflake, green).
- **Agents recommend; humans approve.** Dashed purple edges are control flow. Agents cannot discard detection-critical telemetry or deploy production changes.
- **Optional native AWS ingestion** (Security Lake, Kinesis) is shown with dashed borders.

---

## Assumptions

- **All data is fictional.** Sources, owners, rule IDs, incidents, volumes and findings are illustrative. There are no credentials or real telemetry.
- **Single source of truth for volumes.** `src/data/sources.ts` defines per-source daily volume, SIEM share, retention fraction and compression. All volume figures (canvas, edges, registry, KPIs, simulation throughput, cost defaults) derive from it via `src/data/derived.ts`, so every screen agrees. The default total is 5 TB/day with about 15% routed to the SIEM.
- **Costs are illustrative.** Rates live in `src/utils/cost.ts` (`RATES`, `DEFAULT_COST_INPUTS`) and `src/data/storage.ts`. They are example list-style prices, not quotes. Savings are not guaranteed.
- **Retention periods are examples**, not compliance requirements.
- **AWS icons:** the app uses Lucide fallbacks. To use the official AWS Architecture Icons, download the package from <https://aws.amazon.com/architecture/icons/> and copy SVGs into `src/assets/aws/` named by icon key (`s3.svg`, `glue.svg`, `athena.svg`, `lambda.svg`, `sqs.svg`, `kinesis.svg`, `bedrock.svg`, …). They are picked up automatically.

---

## Project structure

```
src/
  components/
    architecture/   Canvas, graph builder, toolbar, legend, detail panel
    nodes/          Custom React Flow nodes (source, Cribl, zone, AWS service, consumer, agent, governance gate, layer headers)
    edges/          FlowEdge: path-coloured, volume-weighted, animated, dashed for control flow
    common/         Accessible UI primitives (badges, sliders, segmented controls, stats…)
  data/             Central mock datasets: sources, architecture graph, policies, agents, storage tiers, integrations, scenarios
  layouts/          App shell (sidebar + header)
  pages/            One file per navigation section
  services/         FabricApi interface, mock implementation, HTTP adapter skeleton
  simulation/       Simulation clock + synthetic event generator
  store/            Zustand store (UI state, workflows, simulation state machine)
  types/            Domain interfaces (DataSource, TelemetryEvent, ArchitectureNode, DataFlowEdge, RoutingPolicy, AgentRecommendation, StorageTier, CostModel, Integration, SimulationScenario)
  utils/            Cost model, graph traversal / volume resolution, icon registry
  styles/           Tailwind + theme tokens (dark & light)
```

---

## Extending with real backends

The UI depends only on the `FabricApi` interface in `src/services/api.ts`.

1. **Enable HTTP mode.** Copy `.env.example` to `.env.local` and set:
   ```
   VITE_USE_MOCK=false
   VITE_API_BASE_URL=https://icdf-api.example.internal
   ```
   `httpApi` then calls `GET /sources`, `/policies`, `/recommendations`, `/agents`, `/integrations`, `POST /integrations/:id/test` and `POST /policies/:id/transition`. On startup the store is hydrated from these endpoints. If they fail, the bundled mock data stays in place.

2. **Suggested backend mapping** (for example, API Gateway + Lambda):
   | Endpoint | Real source |
   |---|---|
   | `/sources` | Cribl Leader API (`/system/metrics`, source configs) joined with the metadata registry (DynamoDB) and the Glue Data Catalog |
   | `/policies` | Git repo backing Cribl routes and pipelines |
   | `/recommendations`, `/agents` | Agent outputs written by Bedrock agents and Step Functions to DynamoDB |
   | `/policies/:id/transition` | Starts the Step Functions approval workflow. Deployment commits to Git, and Cribl deploys to the worker group |
   | `/integrations/:id/test` | Lightweight health probes (HEC health, Okta/CrowdStrike token check, Athena `SELECT 1`) |

3. **Live metrics.** Replace `simTick` metrics in `src/store/useFabric.ts` with a polling or WebSocket feed (for example, Cribl metrics and CloudWatch `GetMetricData`) and push samples into `sim.metrics`.

4. **Architecture graph.** Nodes and edges are plain data in `src/data/architecture.ts`. Add a component by appending an `ArchitectureNode` (choose a `kind` to get the right renderer) and `DataFlowEdge`s with a `path` (hot / warm / cold / policy / …). The canvas, detail panel, dependency tracing and filters pick it up automatically.

5. **Security.** Keep credentials server-side, use the browser only with your SSO session (`credentials: 'include'`), and scope API responses with the same Lake Formation and IAM controls the platform uses.
