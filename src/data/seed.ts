import type { LearningPayload } from '../domain/learning.ts';

/**
 * The demo library. Public-domain texts, abridged for a single sitting, so the
 * whole learning loop is testable the moment the app opens — no PDF required.
 *
 * Edited texts are abridged: paragraph breaks, spelling and a few connectives
 * are modernised; wording otherwise follows the named public-domain editions.
 */

export type SeedSegment = { chapterTitle: string; content: string };

export type SeedBook = {
  id: string;
  title: string;
  author: string;
  year: string;
  blurb: string;
  segments: SeedSegment[];
  /** Hand-authored payloads, keyed by segment index. The rest are generated. */
  curated?: Record<number, LearningPayload>;
};

const meditations: SeedBook = {
  id: 'seed-meditations',
  title: 'Meditations',
  author: 'Marcus Aurelius · trans. George Long',
  year: '1862 translation',
  blurb: 'Stoic notes on judgement, attention and what is actually in your control.',
  segments: [
    {
      chapterTitle: 'Book Two',
      content:
        'Begin the morning by saying to thyself: I shall meet with the busybody, the ungrateful, the arrogant, the deceitful, the envious, the unsocial. All these things happen to them by reason of their ignorance of what is good and evil. But I, who have seen the nature of the good, that it is beautiful, and of the bad, that it is ugly, and the nature of him who doeth wrong, that it is akin to me — not of the same blood or seed, but partaking of the same mind and of the same portion of the deity — I can neither be injured by any of them, for no one can fix on me what is ugly, nor can I be angry with my kinsman, nor hate him. For we are made for co-operation, like feet, like hands, like eyelids, like the rows of the upper and lower teeth. To act against one another then is contrary to nature; and it is acting against one another to be vexed and to turn away.',
    },
    {
      chapterTitle: 'Of Judgement',
      content:
        'It is not things themselves that disturb men, but their judgements about these things. When we are hindered, or disturbed, or grieved, let us never attribute it to others, but to ourselves; that is, to our own opinions. An uninstructed person will lay the fault of his own bad condition upon others; one who is beginning to be instructed lays the fault on himself; one who is perfectly instructed lays the fault neither on another nor on himself.\n\nRemember that thou art an actor in a play, of such a part as it may please the author to assign: if short, then a short part; if long, then a long one. It is thine to act well the part that is given; but to choose the part belongeth to another.',
    },
    {
      chapterTitle: 'On the Present',
      content:
        'Do not act as if thou wert going to live ten thousand years. Death hangs over thee while thou livest. While it is in thy power, be good.\n\nConfine thyself to the present. No man loses any other life than this which he now lives, nor lives any other life than this which he now loses. The longest and the shortest life come to the same thing; for the present is equal to all, and that which is past is gone. A man cannot lose either the past or the future: for what a man has not, how can anyone take this from him?\n\nWhat then is that which is able to conduct a man? One thing, and only one: philosophy. And this consists in keeping the demon within free from violence and damage, and never to be disturbed by pleasure or pain, to do nothing without a purpose, and to accept whatever is allotted to thee.',
    },
    {
      chapterTitle: 'Of Withdrawal',
      content:
        'Men seek retreats for themselves, houses in the country, sea-shores, and mountains; and thou too art wont to desire such things very much. But this is altogether a mark of the most common sort of men, for it is in thy power whenever thou shalt choose to retire into thyself. For nowhere, either with more quiet or more freedom from trouble, does a man retire than into his own soul, particularly when he has within him such thoughts that by looking into them he is immediately in perfect tranquillity.\n\nConstantly then give to thyself this retreat, and renew thyself. Let thy principles be brief and fundamental, which, as soon as thou shalt recur to them, will be sufficient to cleanse the soul completely, and to send thee back free from all discontent with the things to which thou returnest.',
    },
  ],
  curated: {
    0: {
      version: 1,
      generatedBy: 'remote',
      primer: {
        hook:
          'A Roman emperor opens his private notebook by rehearsing the worst people he will meet today — and then forgives them in advance.',
        guidingQuestion:
          'Before you read: what would change in your morning if you expected difficult people and decided in advance not to be injured by them?',
        vocabulary: [
          {
            term: 'busybody',
            gloss: 'A person who interferes in other people’s affairs without being asked.',
            inContext: 'I shall meet with the busybody, the ungrateful, the arrogant, the deceitful.',
          },
          {
            term: 'kinsman',
            gloss: 'A relative — here, any other human, by shared mind rather than blood.',
            inContext: 'nor can I be angry with my kinsman, nor hate him.',
          },
          {
            term: 'vexed',
            gloss: 'Annoyed, troubled, irritated.',
            inContext: 'it is acting against one another to be vexed and to turn away.',
          },
        ],
      },
      checkpoint: {
        prompt:
          'Pause halfway. The author lists the body parts he compares people to. Predict what claim he is about to make about them.',
        cloze: {
          sentence: 'For we are made for co-operation, like feet, like hands, like ____.',
          answer: 'eyelids',
          options: ['eyelids', 'spears', 'statues'],
        },
      },
      quiz: [
        {
          id: 'med-0-literal',
          tier: 'literal',
          stem: 'According to the passage, why do difficult people behave as they do?',
          options: [
            'They are ignorant of what is good and evil',
            'They have been treated badly by the author',
            'They belong to a different city',
            'They enjoy conflict for its own sake',
          ],
          answerIndex: 0,
          rationale: 'The text attributes their behaviour directly to ignorance, not to malice or history.',
          evidence:
            'All these things happen to them by reason of their ignorance of what is good and evil.',
        },
        {
          id: 'med-0-inference',
          tier: 'inference',
          stem: 'The comparison to “feet, hands, eyelids, and teeth” implies that:',
          options: [
            'People need a leader to coordinate their actions',
            'Humans are built to function as parts of one body, so conflict is self-injury',
            'Bodies are more reliable than minds',
            'The author prefers manual work to argument',
          ],
          answerIndex: 1,
          rationale:
            'Parts of one body cannot harm each other without harming the whole. The passage says acting against one another is “contrary to nature”.',
          evidence: 'For we are made for co-operation, like feet, like hands, like eyelids.',
        },
        {
          id: 'med-0-structure',
          tier: 'structure',
          stem: 'How is the passage organised?',
          options: [
            'Claim about the day → reason for others’ faults → conclusion about how to respond',
            'Story of a specific encounter → moral → prayer',
            'Question → experiment → result',
            'Definition → counterexample → definition refined',
          ],
          answerIndex: 0,
          rationale:
            'It opens with the expected meetings, explains their cause, then draws the consequence for the author’s own conduct.',
          evidence: 'Begin the morning by saying to thyself: I shall meet with the busybody.',
        },
      ],
      summary: {
        thesis:
          'Wrongdoing comes from ignorance, and since other people share our mind, anger at them is a self-inflicted injury.',
        rubric: [
          'Name the cause of others’ behaviour (ignorance)',
          'State the shared-nature argument',
          'Show the conclusion about anger',
        ],
      },
    },
  },
};

const elementsOfStyle: SeedBook = {
  id: 'seed-elements-of-style',
  title: 'The Elements of Style',
  author: 'William Strunk Jr.',
  year: '1918',
  blurb: 'The original short guide to clear English: rules, principles, and the case for omitting needless words.',
  segments: [
    {
      chapterTitle: 'Elementary Rules of Usage',
      content:
        'Form the possessive singular of nouns by adding ’s. Follow this rule whatever the final consonant. Thus write, Charles’s friend, Burns’s poems, the witch’s malice. Exceptions are the possessives of ancient proper names in -es and -is, the possessive Jesus’, and such forms as for conscience’ sake, for righteousness’ sake. But such forms as Moses’ laws, Isis’ temple are commonly replaced by the laws of Moses, the temple of Isis.\n\nThe pronominal possessives hers, its, theirs, yours, and ours have no apostrophe. Indefinite pronouns, however, use the apostrophe to show possession: one’s rights, somebody else’s umbrella.',
    },
    {
      chapterTitle: 'The Serial Comma',
      content:
        'In a series of three or more terms with a single conjunction, use a comma after each term except the last. Thus write, red, white, and blue; gold, silver, or copper. He opened the letter, read it, and made a note of its contents.\n\nThis is the usage of the United States Government Printing Office and of the Oxford University Press. In the names of business firms the last comma is usually omitted: Brown, Shipley and Company. Follow the style of the house in such matters, but be consistent.',
    },
    {
      chapterTitle: 'Parenthetic Expressions',
      content:
        'Enclose parenthetic expressions between commas. The best way to see a country, unless you are pressed for time, is to travel on foot. If the interruption is slight, the commas may be omitted, but it is never wrong to use them. If the interruption is grammatically essential, no commas should be used: the audience, which had been hostile from the start, refused to applaud.\n\nDo not join independent clauses by a comma. If two or more clauses, grammatically complete and not joined by a conjunction, are to form a single compound sentence, the proper mark of punctuation is a semicolon. It is nearly half past five; we cannot reach town before dark.',
    },
    {
      chapterTitle: 'Principles of Composition',
      content:
        'Use the active voice. The active voice is usually more direct and vigorous than the passive. I shall always remember my first visit to Boston is much better than My first visit to Boston will always be remembered by me.\n\nPut statements in positive form. Make definite assertions. Avoid tame, colourless, hesitating, non-committal language. Use the word not as a means of denial or in antithesis, never as a means of evasion. He was not very often on time is weaker than He usually came late.\n\nOmit needless words. Vigorous writing is concise. A sentence should contain no unnecessary words, a paragraph no unnecessary sentences, for the same reason that a drawing should have no unnecessary lines and a machine no unnecessary parts.',
    },
  ],
  curated: {
    0: {
      version: 1,
      generatedBy: 'remote',
      primer: {
        hook:
          'One apostrophe rule explains why you write “Charles’s friend” but “the laws of Moses”, and why “its” never takes one.',
        guidingQuestion:
          'Before you read: how confident are you that you place apostrophes correctly in possessives? Note where your instinct disagrees with the rule.',
        vocabulary: [
          {
            term: 'possessive',
            gloss: 'The grammatical form that shows ownership.',
            inContext: 'Form the possessive singular of nouns by adding ’s.',
          },
          {
            term: 'pronominal',
            gloss: 'Belonging to, or functioning as, a pronoun.',
            inContext: 'The pronominal possessives hers, its, theirs, yours, and ours have no apostrophe.',
          },
          {
            term: 'indefinite pronoun',
            gloss: 'A pronoun without a specific referent, such as somebody or one.',
            inContext: 'Indefinite pronouns, however, use the apostrophe to show possession.',
          },
        ],
      },
      checkpoint: {
        prompt:
          'Pause. You have the rule for singular nouns. Predict: what will the author do with plural nouns ending in s, and with pronouns?',
        cloze: {
          sentence: 'The pronominal possessives hers, its, theirs, yours, and ours have no ____.',
          answer: 'apostrophe',
          options: ['apostrophe', 'hyphen', 'vowel'],
        },
      },
      quiz: [
        {
          id: 'eos-0-literal',
          tier: 'literal',
          stem: 'Which form does the passage recommend for the possessive of “Charles”?',
          options: ['Charles’ friend', 'Charles’s friend', 'Charles friend', 'Charles-es friend'],
          answerIndex: 1,
          rationale: 'The rule says add ’s whatever the final consonant, with narrow exceptions for ancient names.',
          evidence: 'Form the possessive singular of nouns by adding ’s. ... Thus write, Charles’s friend.',
        },
        {
          id: 'eos-0-inference',
          tier: 'inference',
          stem: 'Why does the author accept “the laws of Moses” but reject “Moses’s laws”?',
          options: [
            'Because Moses is a proper noun',
            'Because the -es ending makes the possessive sound awkward, so the of-construction is preferred',
            'Because religious names take no apostrophes at all',
            'Because plural nouns never take ’s',
          ],
          answerIndex: 1,
          rationale:
            'The exception is phonetic and stylistic: the extra sibilant is avoided, and a rewrite is offered instead.',
          evidence: 'But such forms as Moses’ laws, Isis’ temple are commonly replaced by the laws of Moses.',
        },
        {
          id: 'eos-0-structure',
          tier: 'structure',
          stem: 'How does the passage move from one rule to the next?',
          options: [
            'It states the rule, gives examples, then names the exceptions',
            'It gives examples first and never states a rule',
            'It argues for two rival rules without choosing',
            'It lists exceptions alphabetically',
          ],
          answerIndex: 0,
          rationale: 'Each paragraph is rule → examples → exception, and the second paragraph contrasts pronouns.',
          evidence: 'Follow this rule whatever the final consonant. Thus write, Charles’s friend.',
        },
      ],
      summary: {
        thesis:
          'Singular nouns take ’s regardless of final consonant; pronouns like its take none, while indefinite pronouns do.',
        rubric: [
          'State the ’s rule for singular nouns',
          'Mention the ancient-name exception',
          'Contrast pronoun forms',
        ],
      },
    },
  },
};

const selfReliance: SeedBook = {
  id: 'seed-self-reliance',
  title: 'Self-Reliance',
  author: 'Ralph Waldo Emerson',
  year: '1841',
  blurb: 'The essay that made “trust thyself” an argument rather than a slogan.',
  segments: [
    {
      chapterTitle: 'What Is to Be Trusted',
      content:
        'To believe your own thought, to believe that what is true for you in your private heart is true for all men — that is genius. Speak your latent conviction, and it shall be the universal sense; for the inmost in due time becomes the outmost, and our first thought is rendered back to us by the trumpets of the Last Judgement. Familiar as the voice of the mind is to each, the highest merit we ascribe to Moses, Plato, and Milton is that they set at naught books and traditions, and spoke not what men thought, but what they thought.\n\nA man should learn to detect and watch that gleam of light which flashes across his mind from within, more than the lustre of the firmament of bards and sages. Yet he dismisses without notice his thought, because it is his. In every work of genius we recognise our own rejected thoughts: they come back to us with a certain alienated majesty.',
    },
    {
      chapterTitle: 'On Consistency',
      content:
        'The other terror that scares us from self-trust is our consistency; a reverence for our past act or word, because the eyes of others have no other data for computing our orbit than our past acts, and we are loath to disappoint them.\n\nA foolish consistency is the hobgoblin of little minds, adored by little statesmen and philosophers and divines. With consistency a great soul has simply nothing to do. He may as well concern himself with his shadow on the wall. Speak what you think now in hard words, and tomorrow speak what tomorrow thinks in hard words again, though it contradict everything you said today. “Ah, so you shall be sure to be misunderstood.” Is it so bad, then, to be misunderstood? Pythagoras was misunderstood, and Socrates, and Jesus, and Luther, and Copernicus, and Galileo, and Newton, and every pure and wise spirit that ever took flesh. To be great is to be misunderstood.',
    },
    {
      chapterTitle: 'Prayer and the Self',
      content:
        'It is a natural but a superstitious reliance on time and custom that makes us pray for particular goods. Prayer that asks for a thing apart from the labour that earns it is a disease of the will.\n\nAs soon as the man is at one with God, he will not beg. He will then see prayer in all action. The prayer of the farmer kneeling in his field to weed it, the prayer of the rower kneeling with the stroke of his oar, are true prayers heard throughout nature, though for cheap ends. A man’s power is measured by the depth of his sincerity, and sincerity is not a matter of words but of work.',
    },
  ],
  curated: {
    0: {
      version: 1,
      generatedBy: 'remote',
      primer: {
        hook:
          'Emerson claims your most private thought is also the most universal one — and that genius is simply refusing to dismiss it.',
        guidingQuestion:
          'Before you read: recall a thought you had and set aside because it was only yours. What made it easy to dismiss?',
        vocabulary: [
          {
            term: 'latent',
            gloss: 'Present but not yet visible or active.',
            inContext: 'Speak your latent conviction, and it shall be the universal sense.',
          },
          {
            term: 'set at naught',
            gloss: 'To treat as worthless; to disregard entirely.',
            inContext: 'they set at naught books and traditions',
          },
          {
            term: 'firmament',
            gloss: 'The sky or heavens, as a visible arch.',
            inContext: 'more than the lustre of the firmament of bards and sages',
          },
        ],
      },
      checkpoint: {
        prompt:
          'Pause. Emerson has just said we reject our own thoughts because they are ours. Predict what he will claim happens to those thoughts later.',
        cloze: {
          sentence: 'In every work of genius we recognise our own ____ thoughts.',
          answer: 'rejected',
          options: ['rejected', 'borrowed', 'polished'],
        },
      },
      quiz: [
        {
          id: 'sr-0-literal',
          tier: 'literal',
          stem: 'What merit does the author ascribe to Moses, Plato and Milton?',
          options: [
            'They wrote the books everyone still studies',
            'They ignored books and traditions and spoke their own thoughts',
            'They agreed with one another',
            'They were misunderstood in their own lifetime',
          ],
          answerIndex: 1,
          rationale: 'The sentence names exactly this: they set at naught books and traditions.',
          evidence:
            'the highest merit we ascribe to Moses, Plato, and Milton is that they set at naught books and traditions',
        },
        {
          id: 'sr-0-inference',
          tier: 'inference',
          stem: '“They come back to us with a certain alienated majesty” suggests that:',
          options: [
            'Great ideas belong to the past',
            'We only value our own insights once they appear to come from someone else',
            'Genius requires alienation from society',
            'Famous writers stole their ideas',
          ],
          answerIndex: 1,
          rationale:
            'The “alienated” part is the key: the thought is ours, but authority elsewhere makes it look majestic.',
          evidence: 'In every work of genius we recognise our own rejected thoughts',
        },
        {
          id: 'sr-0-structure',
          tier: 'structure',
          stem: 'Which sentence states the passage’s central claim?',
          options: [
            'To believe your own thought … is genius',
            'Familiar as the voice of the mind is to each',
            'Yet he dismisses without notice his thought',
            'Moses, Plato, and Milton',
          ],
          answerIndex: 0,
          rationale: 'The opening sentence is the thesis; the rest supports and explains it.',
          evidence: 'To believe your own thought … is genius.',
        },
      ],
      summary: {
        thesis:
          'Genius is trusting your own private thought, because great minds are simply those who did not dismiss what they themselves thought.',
        rubric: [
          'Name the thesis (self-trust as genius)',
          'Explain the example of Moses, Plato and Milton',
          'Explain the “rejected thoughts” idea',
        ],
      },
    },
  },
};

export const SEED_BOOKS: SeedBook[] = [meditations, elementsOfStyle, selfReliance];

export const DEMO_USER = {
  id: 'demo-user',
  name: 'Demo reader',
  email: 'demo@readtheory.local',
  readingLevel: 'intermediate',
};
