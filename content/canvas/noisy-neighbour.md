---
title: Noisy neighbour
summary: "Three waits on a shared GPU, the knob that matches each, and a formula that only illustrates them."
date: 2026-11-22
draft: false
tags:
  - canvas
  - ai
---

A neighbour on a shared inference GPU is three waits. A long prefill owns the step. A packed batch stretches every token. A full KV cache preempts someone, and they recompute. Log time to first token, time between tokens, and preemptions, per tenant, before changing a scheduler. A single p99 mixes the causes.

The curve is a formula. Quiet is 120 ms because I set it there. The peak, <mark id="nn-times">six times</mark> that, is what the formula does when lost blocks dominate. I have no GPU trace on this page.

<div class="nn" id="nn">

<div class="nn-bar">
  <div class="nn-bar-row">
    <button type="button" id="nn-replay">Replay</button>
    <button type="button" id="nn-play" aria-pressed="false">Play</button>
    <div class="nn-track">
      <div class="nn-track-meta">
        <span id="nn-tl">30.5s</span>
        <span id="nn-ph" data-p="during">Noisy tenant active</span>
      </div>
      <input id="nn-t" type="range" min="0" max="60" step="0.5" value="30.5" aria-label="Timeline in seconds">
    </div>
  </div>
  <p class="nn-now" id="nn-now">The curve is the formula's wait for the protected tenant. Replay runs the minute again.</p>
</div>

<figure class="nn-fig nn-hero">
  <div class="nn-frame">
    <svg id="nn-chart0" class="nn-chart" viewBox="0 0 480 250" role="img" aria-label="Formula for wait over time with no protection"></svg>
    <div class="nn-legend is-left">
      <span><i class="is-noisy"></i>No protection</span>
      <span><i class="is-target"></i>Example target, 350 ms</span>
    </div>
  </div>
  <figcaption><b>Figure 1.</b> <span id="nn-c3">The formula with every coefficient at 1. The line moves with the minute. The 350 ms line is an example I picked.</span></figcaption>
</figure>

<h2 id="two-customers">Two customers, one GPU</h2>
<p>Picture a protected tenant sending a steady trickle of short requests. At 15 seconds a second tenant starts sending long requests, and stops at 45. The GPU's KV cache is a pool of blocks. Every running request holds some, in proportion to its context. This grid is that pool, as the formula counts it.</p>
<figure class="nn-fig">
  <div class="nn-frame">
    <div class="nn-solo">
      <div class="nn-k">The shared KV cache</div>
      <svg id="nn-g0" viewBox="0 0 220 220" role="img" aria-label="Cache blocks"></svg>
      <div class="nn-lost" id="nn-v0"></div>
    </div>
    <div class="nn-legend">
      <span><i class="is-protect"></i>Protected tenant</span>
      <span><i class="is-noisy"></i>Noisy tenant</span>
      <span><i class="is-free"></i>Free</span>
      <span><i class="is-lost"></i>Protected block lost</span>
    </div>
  </div>
  <figcaption><b>Figure 2.</b> <span id="nn-c1">The formula's block counts at the second on the minute.</span></figcaption>
</figure>

<h2 id="why">Match the knob to the wait</h2>
<p>A fix for one wait leaves the others. Read the logs, then pick the row.</p>
<figure class="nn-fig">
  <div class="nn-frame nn-three">
    <div>
      <div class="nn-k">Compute</div>
      <h3>Long prompts hog a step</h3>
      <p>Time to first token jumps. Time between tokens may jump with it. Preemptions stay quiet. vLLM's chunked prefill splits the long prefill and batches it with decodes, and the docs say this favours time between tokens. You give up some time to first token. If one tenant still takes every chunk, take turns: Cohere's deficit round robin, or llm-d's priority bands before dispatch.</p>
    </div>
    <div>
      <div class="nn-k">Slots</div>
      <h3>The batch fills up</h3>
      <p>Many short requests, first-token time up, little eviction. That is admission. A token budget or per-tenant rate limit at the gateway is the first change, because it leaves the GPU alone. Cohere runs one. Tian Pan recommends token budgets and priority lanes. It slows the noisy tenant even when the GPU has spare room, and it does not free blocks already held.</p>
    </div>
    <div>
      <div class="nn-k">Cache</div>
      <h3>Memory runs out</h3>
      <p>vLLM preempts when the KV cache is full, and the preempted request is recomputed. The tail gets worse than the arrival rate suggests. A cap on one tenant's blocks is the software version of a reservation. FairInference and Cunningham's token pools already treat KV cache as an entitlement. I have read the abstracts, and I have not run a cap. If the SLO is hard, give that tenant its own memory: a MIG slice or a dedicated instance.</p>
    </div>
  </div>
  <figcaption><b>Figure 3.</b> Three waits, three knobs. The <a href="#what-the-sources-say">sources</a> are below. The <a href="#test-it">experiment</a> is how I would check them.</figcaption>
</figure>

<h2 id="cost">Where it shows up</h2>
<p>On a real server the tail is the neighbour. A median can look fine while p99 is the tenant who was preempted. The grid above is the formula's picture of that eviction. Tian Pan's 4 to 5 times, against about 1.8 times, is the published shape of the same complaint. I use it as a reason to log the tail per tenant, not as a number this page measured.</p>

<h2 id="fix">The coefficients</h2>
<p>Each checkbox multiplies a term in the formula. Nothing here is a switch on a server. <span class="nn-tag">not run here</span> means I have not measured that knob. Pick a preset, or turn the layers yourself. Click a row in the table to load that setup.</p>
<div class="nn-controls">
  <div class="nn-k">Presets</div>
  <div class="nn-presets" id="nn-presets" role="group" aria-label="Presets"></div>
  <p class="nn-preset-note" id="nn-preset-note"></p>
  <div class="nn-k">Layers</div>
  <div class="nn-layers" id="nn-layers"></div>
</div>
<figure class="nn-fig">
  <div class="nn-frame">
    <div class="nn-pair">
      <div>
        <div class="nn-k">No protection</div>
        <svg id="nn-gA" viewBox="0 0 220 220" role="img" aria-label="Cache without protection"></svg>
        <div class="nn-lost" id="nn-vA"></div>
      </div>
      <div>
        <div class="nn-k">These knobs</div>
        <svg id="nn-gB" viewBox="0 0 220 220" role="img" aria-label="Cache with the selected knobs"></svg>
        <div class="nn-lost" id="nn-vB"></div>
      </div>
    </div>
  </div>
  <figcaption><b>Figure 4.</b> <span id="nn-c4">The same second in the formula, with and without the knobs you have on.</span></figcaption>
</figure>
<p>Green staying near 120 ms means the coefficients I typed are small. It does not mean a stack is safe to ship. The <a href="#what-the-sources-say">source table</a> is what I checked. The <a href="#test-it">experiment</a> is what would replace these curves.</p>
<figure class="nn-fig">
  <div class="nn-frame">
    <svg id="nn-chart" class="nn-chart" viewBox="0 0 480 250" role="img" aria-label="Formula for wait over time"></svg>
    <div class="nn-legend is-left">
      <span><i class="is-protect"></i>These knobs</span>
      <span><i class="is-muted"></i>No protection</span>
      <span><i class="is-target"></i>Example target, 350 ms</span>
    </div>
  </div>
  <figcaption><b>Figure 5.</b> <span id="nn-c5">Both curves from the same formula. The band is the noisy tenant. Drag the chart or the minute.</span></figcaption>
</figure>
<figure class="nn-fig">
  <div class="nn-frame nn-scroll">
    <table id="nn-tbl"></table>
  </div>
  <figcaption><b>Figure 6.</b> The four presets over the same minute. Peak wait is the formula. Throughput kept is the product of the kept coefficients. No work ran.</figcaption>
</figure>
<figure class="nn-fig">
  <div class="nn-frame nn-scroll">
    <table id="nn-cov"></table>
  </div>
  <figcaption><b>Figure 7.</b> <span id="nn-c7">Which coefficient each knob touches. The percentages are the multipliers I chose.</span></figcaption>
</figure>

</div>

## The order I would use

1. Log time to first token, time between tokens, queue time, and preemptions, per tenant.
2. Put a token budget at the door. It is the only change that leaves the GPU alone. A full cache stays full.
3. If long prefills share a step with decodes, turn on chunked prefill, then fair-share the scheduler so one tenant cannot own the chunks. llm-d is explicit that the queue cannot create capacity the GPU does not have.
4. If the logs are preemptions, stop sharing memory with the tenant who has the SLO. A MIG slice or a dedicated instance. Festus, on one A100 with Qwen2.5-1.5B and seven tenants, saw protected p95 of about 2,499 ms shared against about 1,319 ms on a MIG slice in the quiet phase, and the MIG line stayed nearly flat under bursts. He says that is not a universal claim. Darzi et al. report dynamic MIG cutting SLO misses by about 32% and p99 by about 15%, for 5% or less throughput. That paper is about PCIe interference as well as tenants. An idle slice does not serve the neighbour.
5. Leave the other waits alone and they remain. A limiter does not stop a preemption. Chunked prefill does not reserve blocks. A slice does not make the leftover pool fair.

A per-tenant KV cap is the software version of step 4. FairInference proposes a per-token latency guarantee that accounts for shared KV delay. Cunningham's token pools treat KV cache as an entitlement beside throughput and concurrency. I have read the abstracts. Read the papers before calling the idea new, and do not ship the green curve on this page as the result.

## What the sources say

I read each of these. The table says what it shows in its own terms, and what to be careful about. Checked on 22 November 2026. Where a source gives no figures, none are listed. Every millisecond in the figures is an assumption of the formula.

| Source | What it shows | Care |
| --- | --- | --- |
| [Tian Pan, 17 Apr 2026](https://tianpan.co/blog/2026/04/17/multi-tenant-llm-noisy-neighbor-isolation) | Noisy neighbours in multi-tenant LLM serving. KV-cache pressure and shared continuous batching. He recommends token-based rate limits, per-tenant budgets, priority lanes, and dedicated instances for regulated customers. | Opinion essay. Figures such as a GPU saturated by two heavy users are illustrations, not measurements. |
| [Tian Pan, 23 Apr 2026](https://tianpan.co/blog/2026/04/23/hosted-inference-p99-stranger-traffic) | Reports p95/p50 of about 1.8 times for the best providers and 4 to 5 times at peak on shared serverless GPUs. A neighbour's long context can slow shared steps. | Same author and source type. The ratios are cited, not run here. |
| [Cohere, 17 Jun 2026](https://cohere.com/blog/serving-fairness) | Fair scheduling in production for all customers. Per-tenant rate limiter, performance tiers, deficit round robin, then priority within a tenant. | No benchmarks or latency numbers. |
| [llm-d flow control](https://llm-d.ai/docs/dev/architecture/router/flow-control) | Central queues with strict priority bands and round-robin fairness across tenants, enforced before dispatch. It cannot create capacity that is not there. | It trades some first-token time for steadier per-token generation. Queues are in memory only. |
| [vLLM docs, v0.8.2](https://docs.vllm.ai/en/v0.8.2/_sources/performance/optimization.md) | Chunked prefill splits large prefills and batches them with decodes, favouring inter-token latency. When the KV cache is full, requests are preempted and recomputed. | An older version. Current releases may differ. Check before relying on it. |
| [Festus, 30 Mar 2026](https://medium.com/@owumifestus/benchmarking-noisy-neighbor-isolation-on-an-a100-shared-vllm-vs-1g-5gb-mig-slices-d45f777d99f0) | On one A100 with seven tenants, protected p95 was about 2,499 ms shared against about 1,319 ms on a MIG slice in the quiet phase. MIG latency stayed nearly flat under bursts. | One GPU, one model (Qwen2.5-1.5B), one stack. The author says it is not a universal claim. |
| [Darzi et al., arXiv 2508.20274](https://arxiv.org/abs/2508.20274) | A host controller with dynamic MIG, PCIe-aware placement, and guardrails cut SLO misses by about 32% and p99 by about 15% against static MIG and naive placement, for 5% or less throughput. | About interference on the PCIe fabric. For vLLM it reports TTFT p99 gains of 10 to 15%. |
| [Bali et al., arXiv 2609.18112](https://arxiv.org/abs/2609.18112) | FairInference. A per-token latency guarantee for well-behaved clients, accounting for shared KV cache delays. | I read only the abstract. It gives no headline numbers there. |
| [Cunningham, arXiv 2603.00356](https://arxiv.org/abs/2603.00356) | Token pools that treat token throughput, KV cache, and concurrency as entitlements. On Kubernetes with vLLM, they kept P99 bounded for guaranteed workloads. | I read only the abstract. The results there are qualitative. |
| [packet.ai, 18 Jul 2026](https://packet.ai/blog/noisy-neighbor-problem-gpu-cloud) | A cloud vendor article on noisy neighbours. It cites a 3 to 4 times p99 gap and recommends dedicated GPUs. | Vendor marketing. It sells the dedicated tier. I could not verify the cited figures, so I use it for nothing quantitative. |

## The experiment I have not run

I would run one kind of noisy tenant at a time against a vLLM server, and keep the protected tenant's traffic steady. Each row is a prediction that real numbers can kill. There is no probe script in this repo, and no server has run it.

| Mode | Noisy tenant does | Prediction | Knob that should move it | What would kill the prediction |
| --- | --- | --- | --- | --- |
| `prefill` | Bursts of very long prompts | Inter-token p99 and first-token p99 jump during the burst. Few preemptions. | Chunked prefill, then fair scheduling | p99 stays above 2 times baseline with chunked prefill on, and the scheduler is already sharing the step. |
| `slots` | Many short requests at once | First-token p95 rises as requests queue. Little eviction. | Token budget, then fair scheduling | The rise comes with heavy eviction. Then it is a cache problem, and the budget was the wrong first knob. |
| `cache` | Long prompts with long outputs held together | Preemptions and recompute delays. The worst tail, even at a moderate request rate. | A KV cap, or a slice if the SLO is hard | A cap changes nothing, and the preemptions remain. Then compute is the real cause, or the cap is not what the scheduler enforces. |
