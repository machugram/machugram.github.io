---
title: A robot that writes one word at a time
summary: "Explain inference as a robot that writes one word at a time. Then the grown-up names: prefill, decode, sticky notes, the classroom, and a small helper."
date: 2026-11-22
draft: false
tags:
  - canvas
  - ai
---

<div class="ow-open">
  <div>
    <p>Picture a robot that writes one word at a time. That is the whole secret of how AI answers you. It reads the question in one glance. Every word of the answer is a trip through its brain.</p>
    <p>Inference engineering is the job of making that robot fast, cheap, and able to help a lot of people at once.</p>
  </div>
  <svg class="ow-robot" viewBox="0 0 160 160" role="img" aria-label="A friendly robot">
    <line x1="80" y1="18" x2="80" y2="38" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
    <circle cx="80" cy="14" r="8" fill="#efbeab" stroke="currentColor" stroke-width="4"/>
    <rect x="28" y="38" width="104" height="78" rx="26" fill="var(--light)" stroke="currentColor" stroke-width="5"/>
    <circle class="eye" cx="58" cy="72" r="8" fill="currentColor"/>
    <circle class="eye" cx="102" cy="72" r="8" fill="currentColor"/>
    <circle cx="44" cy="92" r="5" fill="#efbeab"/>
    <circle cx="116" cy="92" r="5" fill="#efbeab"/>
    <path d="M62 98 Q80 112 98 98" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
    <rect x="52" y="122" width="56" height="24" rx="10" fill="var(--tertiary)" stroke="currentColor" stroke-width="5"/>
  </svg>
</div>

<div class="ow-toy" id="ow-hero">
  <div class="ow-bar">
    <p class="ow-ask">Ask it: "Why is the sky blue?"</p>
    <button type="button" id="ow-hero-play">Watch it write</button>
  </div>
  <div class="ow-hero-row">
    <div class="ow-chips" id="ow-hero-chips">
      <span class="ow-chip">The</span>
      <span class="ow-chip">sky</span>
      <span class="ow-chip">looks</span>
      <span class="ow-chip">blue</span>
      <span class="ow-chip">because</span>
      <span class="ow-chip">air</span>
      <span class="ow-chip">scatters</span>
      <span class="ow-chip">blue</span>
      <span class="ow-chip">light</span>
      <span class="ow-chip">most</span>
      <span class="ow-chip is-fresh">.</span>
    </div>
    <div class="ow-count"><b id="ow-hero-count">11</b><span>trips</span></div>
  </div>
</div>

## First it learns. Then it answers.

Before you ever talk to it, the robot read an enormous library. That happens once. It takes months, and it costs a fortune.

Every time someone asks a question afterwards, the robot has to work out an answer. That happens again and again, for everyone, all day. Making this part fast and cheap is the whole job.

<div class="ow-split">
  <div>
    <p class="ow-k">Training</p>
    <p class="ow-h">Reading the library</p>
    <p>One huge effort. Finished before you arrive.</p>
  </div>
  <div>
    <p class="ow-k">Inference</p>
    <p class="ow-h">Answering you</p>
    <p>A small effort, repeated millions of times.</p>
  </div>
</div>

## Reading is fast. Writing is slow.

The robot reads your whole question in one glance. It writes the answer one word at a time, because each new word depends on the one before it.

<div class="ow-toy" id="ow-pd">
  <div class="ow-bar">
    <p class="ow-k">One glance, then one word</p>
    <button type="button" id="ow-pd-play">Replay</button>
  </div>
  <p class="ow-label is-first">Your question, read all at once</p>
  <div class="ow-chips" id="ow-pd-q">
    <span class="ow-chip is-read">Why</span>
    <span class="ow-chip is-read">is</span>
    <span class="ow-chip is-read">the</span>
    <span class="ow-chip is-read">sky</span>
    <span class="ow-chip is-read">blue</span>
    <span class="ow-chip is-read">?</span>
  </div>
  <p class="ow-label">Its answer, one word at a time</p>
  <div class="ow-chips" id="ow-pd-a">
    <span class="ow-chip">Air</span>
    <span class="ow-chip">scatters</span>
    <span class="ow-chip">blue</span>
    <span class="ow-chip">light</span>
    <span class="ow-chip is-fresh">.</span>
  </div>
  <p class="ow-read">Trips: <b id="ow-pd-count">6</b>. One to read. Five to write.</p>
</div>

<div class="ow-grown">
  <p class="ow-k">Grown-up version</p>
  <p>Reading the question is <strong>prefill</strong>. Every prompt token runs together, and the math units stay busy. Writing is <strong>decode</strong>. Each step loads the weights from memory for one new token, so memory bandwidth sets the pace. Prefill sets time to first token. Decode sets the pace of the stream.</p>
</div>

## Sticky notes save a lot of rereading

To pick the next word, the robot looks at every word so far. With no notes, it rereads the whole story for each new word. With sticky notes, it writes down what it worked out about each old word once, then only studies the newest one.

<div class="ow-toy" id="ow-kv">
  <div class="ow-bar">
    <div class="ow-seg" role="radiogroup" aria-label="How earlier tokens are handled">
      <input type="radio" name="ow-kv" id="ow-kv-off" value="off">
      <label for="ow-kv-off">No notes</label>
      <input type="radio" name="ow-kv" id="ow-kv-on" value="on" checked>
      <label for="ow-kv-on">Sticky notes</label>
    </div>
    <button type="button" id="ow-kv-play">Replay</button>
  </div>
  <div class="ow-tri" id="ow-kv-grid" aria-hidden="true"></div>
  <div class="ow-legend">
    <span><i class="is-new"></i>Worked out now</span>
    <span><i class="is-memo"></i>Read from a sticky note</span>
  </div>
  <p class="ow-read" id="ow-kv-read">Cells drawn: <b id="ow-kv-work">12</b>. At 1,000 tokens this rule costs <b id="ow-kv-big">1,000</b>.</p>
</div>

<div class="ow-grown">
  <p class="ow-k">Grown-up version</p>
  <p>The sticky notes are the <strong>KV cache</strong>: stored attention keys and values for every earlier token. Work that grew with the square of the length grows in a straight line. The price is memory. The cache grows with each token and with each person the robot is helping at once. On a busy server, that cache is often what decides how many people fit.</p>
</div>

## One classroom, many kids

The robot's brain is heavy to carry, so it answers many kids in the same trip. Watch what happens when one kid finishes early. One way waits until the whole group is done. The other lets a new kid take the empty seat straight away.

<div class="ow-toy" id="ow-batch">
  <div class="ow-bar">
    <p class="ow-k">Same questions, two ways to run the class</p>
    <button type="button" id="ow-batch-play" aria-pressed="true">Pause</button>
  </div>
  <div class="ow-lanes">
    <div>
      <p class="ow-h">Wait for everyone</p>
      <div id="ow-lanes-static"></div>
      <p class="ow-stat">Seats busy <b id="ow-u-static">0%</b> · Kids finished <b id="ow-f-static">0</b></p>
    </div>
    <div>
      <p class="ow-h">A new kid takes the free seat</p>
      <div id="ow-lanes-cont"></div>
      <p class="ow-stat">Seats busy <b id="ow-u-cont">0%</b> · Kids finished <b id="ow-f-cont">0</b></p>
    </div>
  </div>
</div>

<div class="ow-grown">
  <p class="ow-k">Grown-up version</p>
  <p>This is <strong>continuous batching</strong>. The scheduler adds and removes requests at every token step, instead of waiting for the slowest one. It is how a serving engine stays busy when answers have different lengths. These lanes use equal steps, so the wait is the only difference.</p>
</div>

## A small helper who guesses ahead

A tiny, quick helper guesses the next few words. The big robot checks all of those guesses in one trip. It keeps the right ones, fixes the first wrong one, and drops the rest. When the helper is good, several words arrive for the price of one trip.

<div class="ow-toy" id="ow-sp">
  <div class="ow-bar">
    <div class="ow-seg" role="radiogroup" aria-label="Draft quality">
      <input type="radio" name="ow-sp" id="ow-sp-sharp" value="sharp" checked>
      <label for="ow-sp-sharp">Good helper</label>
      <input type="radio" name="ow-sp" id="ow-sp-weak" value="weak">
      <label for="ow-sp-weak">Shaky helper</label>
    </div>
    <button type="button" id="ow-sp-play">Run it</button>
  </div>
  <p class="ow-ask">The sky looks</p>
  <p class="ow-label">Helper's guesses</p>
  <div class="ow-chips" id="ow-sp-guess">
    <span class="ow-chip is-guess">blue<span class="ow-mk is-ok">yes</span></span>
    <span class="ow-chip is-guess">because<span class="ow-mk is-ok">yes</span></span>
    <span class="ow-chip is-guess">air<span class="ow-mk is-ok">yes</span></span>
    <span class="ow-chip is-guess">is<span class="ow-mk is-no">no</span></span>
  </div>
  <p class="ow-label">Big robot's check, one trip</p>
  <div class="ow-chips" id="ow-sp-keep">
    <span class="ow-chip is-keep">blue</span>
    <span class="ow-chip is-keep">because</span>
    <span class="ow-chip is-keep">air</span>
    <span class="ow-chip is-fix">scatters</span>
  </div>
  <p class="ow-read" id="ow-sp-out">4 words for 1 trip through the big robot.</p>
</div>

<div class="ow-grown">
  <p class="ow-k">Grown-up version</p>
  <p>This is <strong>speculative decoding</strong>. A small draft model proposes several tokens. The target model checks them in one forward pass, keeps the matching prefix, and writes the first token the draft missed. The answers still come from the target. The speedup is the acceptance rate: how often the helper is right. A shaky helper misses the first word, and that one trip buys only the correction.</p>
</div>

## So what does an inference engineer do?

They tune three dials that pull against each other. How fast the first word shows up. How many people one machine can serve. What each answer costs. The tricks above are the tools.

| Word | In plain words | What it sets |
| --- | --- | --- |
| **Token** | A word, or a piece of one | The unit the robot reads and writes |
| **Prefill** | Reading the question in one glance | Time to first token |
| **Decode** | Writing, one word per trip | How fast the stream moves |
| **KV cache** | Sticky notes | GPU memory, and who fits |
| **Continuous batching** | Many kids in one trip | Throughput, and cost per token |
| **Speculative decoding** | A helper who guesses ahead | Latency, with the same answers |
