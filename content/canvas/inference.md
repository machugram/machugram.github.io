---
title: Canvas
summary: Canvas for Inference - links and raw notes
date: 2026-11-20
draft: false
tags: 
- canvas
- ai
---

## Links

- [[one-word-at-a-time | A robot that writes one word at a time]] — inference, told first to a five-year-old
- [[noisy-neighbour | Noisy neighbour]] — three waits on a shared GPU, and the knob that matches each
- [Models can communicate via inference servers](https://www.lesswrong.com/posts/7wzWuLP3HhyBLmKfo/models-can-communicate-via-inference-servers-despite-being)
- [I built an LLM inference engine from scratch](https://medium.com/@Rishavtalks/i-built-an-llm-inference-engine-from-scratch-heres-what-i-learned-832113de2300)
-[Learn Inference Engineering](https://inferenceengineering.tech/chapters/inference/)
-[Tiny LLM Inference Intro](https://medium.com/@shrony101/curious-mind-wants-to-know-inference-part-1-6ac8e891fd9b)
- [A good video on LLM Inference](https://youtu.be/I2QhfZ0aVmk?si=N5PgIbd2DNPR43S6)

## Thoughts
What even is inference?
A large language model is just an autocomplete on steroids. It takes a series of [tokens](https://blogs.nvidia.com/blog/ai-tokens-explained/) (you can think of words instead of tokens) and then gives a rough probability distribution of the next token. Now inference is using that autocomplete to generate text. The engines like vLLM and SGLang exist because of serving, which is doing it for many users at once on limited GPU memory. So they are mostly about scheduling tasks and allocating resources in an optimal way.


From the Medium post:
- Naive inference
- Continuous batching (naive and optimized)
- KV cache: without it, every new token recomputes the matrices. O(n²) for an n-token sequence.
- True GPU batching
- Paged attention





