---
title: Chinese Word Segmentation
description: Chinese is written without spaces. Finding the words is the hard part.
date: 2026-01-17
medium: https://medium.com/@thebillyorr/chinese-word-segmentation-an-nlp-nightmare-eb67192ffa4b
---

We take the spacebar for granted.

In English, spaces are a reliable cue for where one word ends and the next begins. In Chinese natural language processing, that cue is missing; a sentence is a continuous stream of characters.

![English uses spaces as delimiters; Chinese writes characters with no spaces](/blog/chinese-word-segmentation/delimiters.svg)

That becomes obvious the moment you try to build a tool for language learners. Imagine a reader where someone can tap a character and see its definition and pinyin. A definition for that single character is often not enough. In Chinese, meaning frequently lives in the combination. If someone taps 学, the reader should not merely return “learn". It has to recognize that 学 is part of the compound 学习, to learn or to study.

![Character glosses for 学 and 习 versus a single word gloss for 学习](/blog/chinese-word-segmentation/gloss-xuexi.svg)

That is the foundational problem. Before a passage can be mapped to dictionary entries, the boundaries between words have to be found.

## Forward Maximum Matching

The intuitive place to start is a heuristic called forward maximum matching. It is a greedy algorithm that tries to scan a sentence by taking the longest string it can find in a dictionary.

The algorithm starts at the beginning of a sentence with a maximum window, say four characters. It looks that string up. If there is no match, it drops the final character and tries again. When a match is confirmed, it cuts that segment as a token and starts over from the next character.

![Forward maximum matching finds 我, then 喜欢, then 学习](/blog/chinese-word-segmentation/fmm-success.svg)

Forward maximum matching is fast — but the same greedy approach that makes it efficient also makes it prone to errors. Two failure scenarios show up repeatedly.

### Dictionary Limitations

Forward maximum matching ties *segmentation* and *dictionary lookup* into one step, so it is only as accurate as its dictionary. Real dictionaries are often imperfect, and if an entry is missing, the algorithm is highly susceptible to segmentation errors.

When it meets a word it does not know, the best case is a shorter match, or a run of single characters. The worst case is a character with no dictionary entry at all. If 喜欢 is missing, the scan can fall through to 喜 and 欢, and a single verb becomes two unrelated characters.

![When 喜欢 is missing from the dictionary, forward maximum matching falls through to 喜](/blog/chinese-word-segmentation/fmm-missing-dict.svg)

### No Semantic Context

Even with a theoretically perfect dictionary, forward maximum matching can still make mistakes. Namely, the algorithm cannot read syntax. It can only recognize patterns.

Take 他从马上下来了, “he got down from the horse.” A greedy scan finds 马上, which is in the dictionary as the adverb “immediately,” and segments the sentence as:

他 / 从 / 马上 / 下来 / 了

He / from / immediately / come down.

![Forward maximum matching greedily takes 马上 in 他从马上下来了](/blog/chinese-word-segmentation/fmm-horse-error.svg)

Every piece is a real dictionary word, but the segmentation is still wrong. In this sentence it should be:

他 / 从 / 马 / 上 / 下来 / 了

He / from / horse / top / come down.

The algorithm cannot tell a compound word from two characters that happen to sit next to each other. To get further, we have to stop locking in the first long match and leave room for more than one reading of the same span.

## Directed Acyclic Graph

Libraries such as [Jieba](https://github.com/fxsjy/jieba) treat a sentence as a space of probabilities rather than a string to be cut once. Instead of committing to one cut at a time, Jieba first builds a directed acyclic graph of every dictionary word that appears in the sentence. Starting at each character, it searches a prefix dictionary — often built as a [trie](https://en.wikipedia.org/wiki/Trie) — for every word that begins there. Each match becomes an edge. If nothing longer matches at a position, a one-character edge is still added, so the graph always covers the sentence.

In 他从马上下来了, the character 马 begins at least two dictionary words: 马, one character, and 马上, two characters. Two edges leave that node. The same sentence also contains 下来. That gives four segmentations worth caring about here: all singles; 马上 only; 下来 only; or both.

![DAG for 他从马上下来了 with skip edges for 马上 and 下来, and four possible segmentations](/blog/chinese-word-segmentation/dag.svg)

The edges only point forward, so the graph never loops. Overlapping readings stay on the graph together — if characters 1–2 form a word and characters 2–3 form another, both edges are kept for the scorer to decide between later.

### Assigning Weights

Each word in the prefix dictionary carries a weight from a training corpus: the log of its relative frequency,

$$
W(k) = \ln\left(\frac{f(k)}{N}\right)
$$

where $f(k)$ is the frequency of word $k$ and $N$ is the total token count in the corpus.

We use the log because a sentence score is really a product of many small probabilities. Multiply enough values like $0.0004$ and floating point underflows to zero. Logs turn that product into a sum, which is stabler and cheaper to compute. Since $\ln(p)$ is negative for any probability below 1, “most probable” means the path whose weights sum closest to zero.

Dynamic programming walks the sentence from the end toward the start, storing at each position the best score for reaching the end. When it arrives at the first character, the stored path is the segmentation.

![Weighted DAG for 他从马上下来了 using log relative frequencies](/blog/chinese-word-segmentation/dag-weights.svg)

At each position, Jieba compares the compound’s weight against the sum of the singleton weights that cover the same span (plus whatever follows). A rare two-character entry can lose to two very common singles. In other words, having a longer edge on the graph does not guarantee the scorer will take it.<sup id="fnref1"><a class="footnote-ref" href="#fn1">1</a></sup>

The directed acyclic graph is better - but it struggles to segment unknown words, such as proper nouns. It is, after all, still reliant on dictionary entries to draw edges.

### The Buffer

Suppose we replace 他 with a name like 张小明. On stock Jieba, 张, 小, 明, and 从 all come out of the path as singles. This is not ideal as 张小明 is a name and we'd like our segmentation algorithm to group them together.

![Path singles for 张小明从 accumulate in the residual buffer until the multi-character dictionary edge 马上](/blog/chinese-word-segmentation/oov-buffer.svg)

Those consecutive single nodes are exactly what the diagram is pointing at: the optimal path segments that particular stretch into a sequence of single characters. There *is* a way to handle cases like this — a hidden Markov model — but Jieba does not throw the whole sentence at that model. First it has to isolate the stretch.

It does that with a string buffer as it walks the chosen path left to right:

- Every singleton on the path is appended to the buffer.
- When the path hits a multi-character dictionary word, the buffer is flushed first; then that dictionary word is emitted as-is.

So for 张小明从马上下来了, the characters before 马上 pile into the four-character string 张小明从. When that buffer flushes a multi-character stretch that is **not** itself in the dictionary, Jieba runs a hidden Markov model over the substring.<sup id="fnref2"><a class="footnote-ref" href="#fn2">2</a></sup> 张小明从 is exactly that case — which is what queues the hidden Markov model.

## Hidden Markov Models

A hidden Markov model assumes we cannot see the boundaries, but we can see the characters and infer the role each one plays. Every character is given one of four states:

- B, the beginning of a multi-character word
- M, the middle of a word of three characters or more
- E, the end of a multi-character word
- S, a character that is a word on its own

Jieba ships three tables learned from corpora: start probabilities, transition probabilities, and emission probabilities.

Transition probabilities are fixed for the language, not recomputed per word. They describe how BMES states tend to follow one another in Chinese — B→E is common because so many words are two characters long; B→B is simply not allowed. The legal directions are part of that same picture. Stored as natural logs, a B→E transition of about $-0.5108$ is $e^{-0.5108} \approx 0.60$, roughly a 60 percent chance.

```
P = {
  'B': {'E': -0.510825623765990, 'M': -0.916290731874155},
  'E': {'B': -0.5897149736854513, 'S': -0.8085250474669937},
  'M': {'E': -0.33344856811948514, 'M': -1.2603623820268226},
  'S': {'B': -0.7211965654669841, 'S': -0.6658631448798212}
}
```

<p class="diagram-caption">Jieba’s default transition table — these values have been unchanged in the project since 2013.</p>

Emission probabilities are character-specific. They say how likely a particular character is under each state. For 张, the values packaged with Jieba are:

```
P = {
  '张': {
    'B': -6.137884934646718,
    'M': -8.18403193561601,
    'E': -7.207011157327262,
    'S': -7.130101214311793
  }
}
```

B is already the strongest emission for 张 among the four states. The model is decoded with [Viterbi](https://en.wikipedia.org/wiki/Viterbi_algorithm), which finds the single most likely sequence of hidden states.

### Walking the Trellis

For 张小明, that search can be drawn as a trellis: one column per character, one row per state.

![Empty BMES trellis for 张小明](/blog/chinese-word-segmentation/trellis-empty.svg)

<p class="diagram-caption">An empty trellis for 张小明 — columns are characters, rows are BMES states.</p>

The first column is initialized from start probability plus emission.<sup id="fnref3"><a class="footnote-ref" href="#fn3">3</a></sup> For 张 that gives about $-6.40$ for B and $-8.60$ for S. A span cannot open in the middle or at the end of a word, so M and E get $-\infty$ here.

![Trellis after initializing scores for 张](/blog/chinese-word-segmentation/trellis-init.svg)

<p class="diagram-caption">First column filled. Only B and S are legal starts.</p>

Next, draw the legal transitions out of that column. The same BMES grammar baked into the transition table applies: B can be followed by M or E, not by another B or by S; E can be followed by B or S; and so on. Only those edges are drawn.

![Legal BMES transitions leaving the first column](/blog/chinese-word-segmentation/trellis-transitions.svg)

<p class="diagram-caption">Legal BMES transitions leaving the first column.</p>

Viterbi then scores each later character from the states of the one before it. In log space the recurrence is:

$$
\mathrm{Score}(S_k)=\max_{S_{k-1}\in\mathrm{Parents}(S_k)}\big(\mathrm{Score}(S_{k-1})+\mathrm{Transition}(S_{k-1}\to S_k)\big)+\mathrm{Emission}(S_k,c_k)
$$

where $S_k$ is the state at position $k$, $c_k$ is the character there, Transition and Emission come from the tables above, and the max keeps only the best legal parent.

![Second column filled after the first Viterbi step](/blog/chinese-word-segmentation/trellis-step-2.svg)

<p class="diagram-caption">Second column scored.</p>

Each node keeps only its best incoming parent and a pointer back to it. Edges that came from $-\infty$ parents can be dropped.

![Paths from unreachable −∞ parents shown dashed](/blog/chinese-word-segmentation/trellis-prune.svg)

<p class="diagram-caption">Paths from unreachable −∞ parents are pruned.</p>

The same score-and-prune step continues into the third column.

![Transitions into the third column before those scores are filled](/blog/chinese-word-segmentation/trellis-step-3.svg)

<p class="diagram-caption">Transitions into the third column, before those scores are filled.</p>

![Fully scored trellis for 张小明](/blog/chinese-word-segmentation/trellis-scored.svg)

<p class="diagram-caption">Fully scored trellis for 张小明.</p>

At the last character, Jieba only compares the legal endings for a finished buffer: **E and S**. A complete BMES tagging cannot stop in B or M — every word inside the buffer has to finish. Here E scores about $-18.81$ and S about $-22.62$, so E wins. Following the pointers backward recovers B, M, E: one three-character word.

![Final trellis with the B→M→E path highlighted](/blog/chinese-word-segmentation/trellis-final.svg)

<p class="diagram-caption">Backtracking from E recovers B → M → E: 张小明 as one word.</p>



## Conclusion

A dictionary alone is not enough. Forward maximum matching is simple and fast, but it fails when entries are missing or when a legal compound is the wrong cut for the sentence. A directed acyclic graph improves on that by keeping every dictionary-supported segmentation and choosing among them by frequency — but it still relies on a dictionary. Using a hidden Markov model can recover structure the dictionary never listed, which is how a name like 张小明 gets segmented as one word.

But this is only one pipeline. Chinese word segmentation remains an active research problem: contextual ambiguity, domain-specific vocabulary, and evolving language (slang) continue to pose challenges that dictionary frequencies and character-level statistical models alone cannot fully address.

<section class="footnotes" aria-label="Footnotes">
<ol>
<li id="fn1">
<p>On 他从马上下来了, stock Jieba’s scored path still keeps 马上 — the same mistake forward maximum matching made. The residual HMM does not reopen that span, because 马上 left the path as a multi-character dictionary word. Lexicon + frequency cannot always resolve ambiguity among known words; approaches that use sentence context, such as <a href="https://github.com/lancopku/pkuseg-python" target="_blank" rel="noopener noreferrer">pkuseg</a> or transformer-based taggers, are aimed at that class of error. <a class="footnote-back" href="#fnref1">↩</a></p>
</li>
<li id="fn2">
<p>Jieba’s buffer flush has three outcomes: (1) empty or a single character → emit it directly; (2) two or more characters whose concatenation is <em>not</em> in the dictionary → run the HMM; (3) two or more characters that <em>are</em> a dictionary word → keep them as singles, since dynamic programming already preferred that reading. The main text follows case 2. <a class="footnote-back" href="#fnref2">↩</a></p>
</li>
<li id="fn3">
<p>First-column scores are start probability plus emission, not emission alone. Start probabilities say how likely a span is to open in each BMES state; only B and S are allowed, so M and E are effectively −∞. For 张, that sum is about −6.40 for B and −8.60 for S. Jieba ships the start table next to its transition and emission tables. <a class="footnote-back" href="#fnref3">↩</a></p>
</li>
</ol>
</section>
