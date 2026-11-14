---
title: Chinese word segmentation
description: Chinese is written without spaces. Finding the words is the hard part.
date: 2026-01-17
---

We take the spacebar for granted.

In English, it is the silent arbiter of meaning: a clear, reliable boundary that tells us where one word ends and the next begins. In Chinese natural language processing, that boundary does not exist. A Chinese sentence is a continuous stream of characters.

This becomes obvious the moment you try to build a tool for language learners. Imagine a reader where a person can tap a character and see its definition and pinyin. A definition for that single character is often not enough. In Chinese, meaning is frequently in the combination of characters. If someone taps 学, the reader should not merely return “to study.” It has to recognize that 学 is part of the compound 学习, to learn.

That is the foundational problem. Before a passage can be tokenized, mapped to entries in a dictionary, the boundaries between words have to be found.

> In English, tokenization is a trivial task of splitting strings by whitespace. In Chinese, segmentation is a problem of linguistic disambiguation.

## Forward maximum matching

The intuitive place to start is a heuristic called forward maximum matching. It is greedy. It tries to scan a sentence the way a person does, by taking the longest string it can find.

The algorithm starts at the beginning of a sentence with a maximum window, say four characters. It looks that string up in a dictionary. If there is no match, it drops the final character and tries again. When a match is confirmed, it cuts that segment as a token and starts over from the next character.

It is fast, and its greed is also how it fails. The failures fall into two kinds.

### Dictionary limitations

Forward maximum matching ties segmentation and tokenization into one step, so it is only as good as its dictionary. Real dictionaries are incomplete. If an entry is missing, the algorithm is guaranteed to make a mistake.

When it meets a word it does not know, the best case is a shorter match, or a run of single characters. The worst case is a null token: a character in the text with no entry in the dictionary at all. Split 喜欢 into 喜 and 欢 and a single verb becomes two unrelated characters.

### No semantic context

A perfect dictionary would not finish the job. The algorithm cannot read syntax. It can only recognize patterns.

Take 他从马上下来了, “he got down from the horse.” A greedy scan finds 马上, which is in the dictionary as the adverb “immediately,” and segments the sentence as:

他 / 从 / 马上 / 下来

He / from / immediately / come down.

Every piece is a real dictionary word, and the segmentation is still wrong. In this sentence it should be:

他 / 从 / 马 / 上 / 下来

He / from / horse / off / come down.

The algorithm cannot tell a compound word from two characters that happen to sit next to each other. To get further, segmentation has to be separated from tokenization. The goal is no longer “find a word we already know.” It is “find where a word is.”

## The probabilistic shift

Libraries such as Jieba treat a sentence as a space of probabilities rather than a string to be cut. The process maps every possible word boundary, then chooses a statistically best path.

### A directed acyclic graph

Forward maximum matching commits to the longest word it sees. The graph does not. Starting at the first character, it searches a prefix dictionary, often a trie, for every word that starts there and also occurs in the sentence. Each match becomes an edge.

In 他从马上下来了, the character 马 begins two dictionary words: 马, one character, and 马上, two characters. Two edges leave that node. From the whole graph there are four ways to segment the sentence. One is the naive single-character cut. The other three use one or more of the two-character words.

The edges only point forward, so the graph never loops. Overlaps survive into the next step. If the first two characters are a word and the second and third are also a word, both paths stay available.

### Choosing a path

Each word in the prefix dictionary carries a weight from a training corpus. Those weights are stored as natural logarithms. A long sentence is a long product of small probabilities, and multiplying numbers like 0.0004 eventually underflows to zero. In log space the products become sums, which are cheaper and do not collapse.

Because the log of a probability below 1 is negative, the search wants the sum closest to zero. Dynamic programming walks the sentence from the end toward the start, storing at each position the best score for reaching the beginning. When it arrives at the first character, the stored path is the segmentation.

A good dictionary still meets words it has never seen. Replace 他 with a nickname like 林木木 and that name will not be in the prefix dictionary. If the best path through that stretch is a run of single characters, that is a signal: nothing longer matched. That is when the next stage takes over.

### Hidden Markov models

A hidden Markov model assumes we cannot see the boundaries, but we can see the characters and infer the role each one plays. Every character is given one of four states:

- B, the beginning of a multi-character word
- M, the middle of a word of three characters or more
- E, the end of a multi-character word
- S, a character that is a word on its own

Jieba ships two tables learned from corpora.

Transition probabilities say how likely one state is after another. They are stored as logs. A transition of about −0.5108 from B to E is roughly a 60 percent chance.

```
P = {
  'B': {'E': -0.510825623765990, 'M': -0.916290731874155},
  'E': {'B': -0.5897149736854513, 'S': -0.8085250474669937},
  'M': {'E': -0.33344856811948514, 'M': -1.2603623820268226},
  'S': {'B': -0.7211965654669841, 'S': -0.6658631448798212}
}
```

Emission probabilities say how likely a particular character is, given a state. For 林, the beginning state is far more plausible than the others:

```
P = {
  '林': {
    'B': -3.6544978750449433,
    'E': -8.125041941842026,
    'M': -7.817392401429855,
    'S': -6.3096425804013165
  }
}
```

The model is decoded with Viterbi, which finds the single most likely sequence of hidden states. If an unknown four-character stretch is tagged B, E, B, E, that is two begin-to-end cycles: two words, not one.

Jieba does not run this over the whole sentence. It keeps a buffer of the characters the dictionary could not explain, and only those go through the model.

The first character cannot be M or E. A word cannot start in the middle or at the end, so those start scores are negative infinity. The legal transitions are just as strict. B can be followed by M or E, not by another B or by S.

Viterbi then scores each later character from the states of the one before it, which is the Markov assumption: the next state depends on the current state, the transition into it, and the emission of the character. At every node it keeps only the incoming path with the best score and stores a pointer back to it.

By the last character there are four surviving paths, one ending in each state. The best of those four is chosen, and the pointers are followed backward to recover the sequence. For 林木木 the result is B, M, E: one three-character word. The model can recognize a name that was never in the dictionary.

## Conclusion

Language changes faster than a dictionary. New slang and personal names are the real test of a segmenter. A dictionary alone falls into the single-character trap and breaks the meaning apart. A probability model is what bridges the gap.

These models are what [Steamed](https://www.steamed.app) uses to segment Chinese for a reader. The diagrams from the original version of this essay are on [Medium](https://medium.com/@thebillyorr/chinese-word-segmentation-an-nlp-nightmare-eb67192ffa4b).
