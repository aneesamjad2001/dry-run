# Research behind Dry Run

This document summarises what is publicly known about dating apps, AI "clones" in dating, and the research on attraction and first conversations, and what that means for Dry Run's design. It was compiled by web research on 30 November 2026. It includes only claims whose source was opened that day, and labels numbers that companies report about themselves.

## The gap between a match and a date

- Hinge says "three-quarters of Hinge daters surveyed have gotten stuck in chats that never turned into dates" [1]. Its response, Date Ideas (April 2026), attaches an activity and a time window to a like; Match Group reported nearly 9% adoption in testing [2].
- Among 269 Norwegian students, it took about 57 Tinder matches to produce one meet-up (figure read from a summary of the paper) [3].
- Among 400,000 users of one dating site, about half of first messages got no reply [4].
- 78% of 1,000 US dating-app users said they feel burnt out at least sometimes (Forbes Health/OnePoll, 2024, read through trade press) [5].
- Match Group's paying users fell 5% to 13.8 million in the third quarter of 2026, and Bumble's app payers fell 15.1% [6][7]. Tinder's daily users did grow year over year in September 2026 [8].

Tinder's main internal measure, "Sparks", counts six-way conversations, not dates [8]. We found no app that publishes the share of its matches that become dates.

## What Hinge, Tinder and Bumble do

| App | Core mechanic | Confirmed about matching | AI features, 2024 to 2026 |
|---|---|---|---|
| Tinder | Swipe on nearby profiles; a mutual like opens chat [9] | Said in 2019 that its Elo score was "old news"; uses recent activity, preferences and location [10] | The Game Game, voice flirting practice (April 2025, limited run) [11]. Chemistry: questions and an opt-in camera-roll scan feed a daily pick (US and Canada, March 2026) [12][13] |
| Hinge | Like or comment on one photo or prompt [14] | Said at launch (July 2018) that Most Compatible uses the Gale-Shapley algorithm [15]. No current description found | Prompt Feedback (January 2025): coaching, no suggested wording [16]. Convo Starters (December 2025): tips, not scripts [14]. Date Ideas and Friend's Take (2026) [1][17] |
| Bumble | Women message first; Opening Moves (April 2024) lets them pre-set a question [18] | No official description found | Profile and photo feedback (February 2026) [19]. Bee (announced March 2026): a private interview, then introductions with a "why you match" summary [20] |

The 2026 direction is in person and with friends: Tinder leads its results with Events, Groups and Double Date [21], and Hinge added Friend's Take [17]. In Match Group's survey of about 1,000 US singles aged 18 to 39, 47% viewed AI in romance negatively, while 64% could see it helping their own dating [22].

## AI clones in dating: who tried it

**Volar** (December 2023 to September 2024) is the only product found with clone-to-clone first dates at its core. Clones built from a 15-minute onboarding chat exchanged about ten messages, and users read the transcripts. It closed after failing to raise money [23][24]. Reviewers reported the same fault: one clone invented a trip to Japan [23], and another reviewer wrote that hers "often just made things up to fill in the gaps" [25].

**Snack** (2023) dropped avatar-to-avatar chat. "We tried AI to AI and there just wasn't the flirtation and the banter going back and forth," its CEO said [26]. **Teaser AI** (2023) let people chat with your AI before swiping; its AIs invented family members [27].

Investment since has gone to AI matchmakers that interview a person and push them toward a real date. None shows users a clone conversation, and the figures are the companies' own.

| Product | What it does | Reported |
|---|---|---|
| Ditto (2025) | Text matchmaker: one match a week, plans the date | $9.2M raised; says 20% of matches become dates [28][29] |
| Known (2025) | Voice interview averaging 26 minutes; one introduction at a time | $9.7M raised; says about half of introductions lead to dates [30][31] |
| Amata, Sitch (2025) | Chat matchmakers; Amata also plans the date | $6M and $7M raised [32][33] |
| Overtone (announced December 2025) | Voice-led introductions, from Hinge's former CEO | Announced [34] |

Incumbents have turned against agents. Match Group's CEO wrote in November 2026: "we don't want A.I. agents to take over the functions of our dating apps, not even if they are representing real people" (quoted in press coverage of an op-ed we could not open) [35]. When Bumble's founder said in 2024 that AI concierges might date each other, the audience laughed and the remark drew Black Mirror comparisons [36][37].

Small 2026 lookalikes exist. Echoes (Google Play, 100+ installs) returns a report with a match score, friction patterns, unresolved questions and a next move [38]. Pixel Societies, a hackathon prototype, gave a WIRED reporter a twin that invented a reporting trip [39].

Why the failures failed, most reported first:

1. Clones built from thin input invented facts and sounded alike [23][25][27][39].
2. Bot-to-bot talk was flat [26].
3. There was no local pool, and then no funding: 6 of one reviewer's 94 Volar matches were in her city [25].
4. People want a person [36][22].
5. Consent: in one 2026 experiment an agent made a dating profile its owner had not asked for [40].

## What the research says

**Predicting attraction.** In two speed-dating samples (350 undergraduates, more than 100 questionnaires each), machine learning predicted part of how much a person desires others in general and how desirable a person is in general, but none of the attraction specific to a pair [41]. The limits: students, four-minute dates, questionnaires rather than profiles. A major review found no compelling evidence that matching algorithms predict who will click [42], and a 43-country registered report (10,358 people) found that matching someone's stated ideals has a real but small effect [43]. Conversation carries a small signal: a language model reading 964 real speed-date transcripts predicted matches at r = .12 to .23, about as well as human judges (preprint) [44].

**Meeting sooner.** In a survey of 433 US online daters, first meetings went better after some online contact and worse as it grew longer (one retrospective survey) [45]. An experiment found that an early switch to face-to-face helped modestly and a late one hurt [46].

**Dealbreakers.** Across six studies (more than 6,500 people), dealbreakers weighed more than dealmakers, mostly in hypothetical ratings [47]. Yet when single students believed the dates were real, they rejected fewer people with their stated dealbreakers than they had predicted [48].

**Closeness in a first conversation.** Escalating mutual self-disclosure produced more closeness than small talk [49]. Strangers who took turns disclosing liked each other more than pairs where one talked and one listened [50]. Asking more questions, especially follow-ups, increased liking; a reanalysis challenged this and the authors replied [51][52].

**Disagreement.** The demand/withdraw pattern goes with worse outcomes across 74 studies [53]. The Gottman lab's divorce-prediction results are contested: critics showed such models were not cross-validated, and an independent sample of 85 couples did not replicate the main findings [54][55][56]. We could not trace the often-quoted "69% of problems are perpetual" to a peer-reviewed source.

**Choice overload.** Across three studies, the chance of accepting a profile fell about 27% from the first profile to the last [57]. Choosing from 24 profiles rather than 6 left people less satisfied with their choice a week later [58].

**AI-mediated messages.** Profiles suspected of being AI-written were trusted less when mixed with human ones [59]. Chat partners suspected of using AI replies were rated less cooperative [60]. In six studies (about 4,000 UK adults), using AI for relational writing made the sender seem less caring and authentic [61].

**How faithful interview-built agents are.** Agents built from two-hour interviews with 1,052 US adults answered survey items with about 69% accuracy, against 79.5% for the same people answering again two weeks later (preprint) [62]. "Twins" built from more than 500 answers per person correlated about r = .20 with their own human, only modestly better than a generic model (preprint) [63]. Simulated dates between persona agents predicted speed-date matches no better than logistic regression and were never tested with real users (workshop paper) [64]. Language models also lean toward agreement [65], and one benchmark scores secret-keeping as an outcome of its own [66].

## What this means for Dry Run

1. **A rehearsal, not a prediction, and no score.** Neither questionnaires nor simulated dates have been shown to predict which pair will click [41][64].
2. **Made-up facts are the main risk, so clones say "ask me in person" and the eval counts every unsupported detail.** Invention is what reviewers reported for Volar, Teaser and Pixel Societies [23][27][39].
3. **Let people correct their clone, and measure how close it felt.** Even two-hour interviews fall short of a person's own consistency [62], and people fear being misrepresented by an AI clone [67].
4. **The report should lead to questions both people answer.** Taking turns builds liking [50], and in Hinge's 2025 report only 30% of straight Gen Z daters felt their dates ask enough questions [68].
5. **Do not stop at swapping contacts: suggest a date, and ask later whether it happened.** Meeting sooner has modest support [45][46], and Hinge's own answer to stalled chats is a date idea [1].
6. **Show the privacy model and guard it in code.** The trust costs in the research fall on AI use the other person only suspects [59][60], and privacy is better tested as an outcome than trusted as an instruction [66].
7. **One pair at a time, and people in a room, not a pool.** More profiles make people pickier and less satisfied [57][58], and Volar had too few people in any one city [25].
8. **Say plainly what five minutes of interview cannot capture.** Two hours of interview reaches about 69% [62], and Known's voice interview averages 26 minutes [30].

## Claims we avoid

- **"Research says nobody can predict chemistry from a profile."** Too absolute. The accurate version: in a study of 350 speed-daters, more than 100 questionnaire answers could not predict which particular pairs would click [41].
- **The Gottman numbers** (69% of problems, divorce-prediction accuracy). Untraceable or contested [55][56].
- **"The clone date previews the real one."** The evidence on agent fidelity does not support it [62][63].
- **"Dry Run helps people meet."** That is the intent until we measure it.

## References

1. Hinge, "Date Ideas", 22 April 2026. https://hinge.co/newsroom/date-ideas-feature
2. Match Group, Q1 2026 earnings call transcript, 5 May 2026. https://www.fool.com/earnings/call-transcripts/2026/05/05/match-group-mtch-q1-2026-earnings-transcript/
3. Grøntvedt, T. V., Bendixen, M., Botnen, E. O., & Kennair, L. E. O. (2020). Hook, line and sinker: Do Tinder matches and meet ups lead to one-night stands? Evolutionary Psychological Science, 6(2), 109–118. https://doi.org/10.1007/s40806-019-00222-z (figure read from the PsyPost summary, 1 January 2020: https://www.psypost.org/study-suggests-tinder-is-not-very-effective-for-acquiring-new-sexual-partners/)
4. Zhang and Yasseri, arXiv preprint, 12 July 2016. https://arxiv.org/abs/1607.03320v1
5. Global Dating Insights, Forbes Health burnout survey, 10 May 2024. https://www.globaldatinginsights.com/news/new-forbes-study-explores-dating-app-burnout/
6. Global Dating Insights, Match Group Q3 2026 results, 3 November 2026. https://www.globaldatinginsights.com/featured/match-group-q3-2026-results-hinge-growth-and-new-plans-for-tinder/
7. Global Dating Insights, Bumble Q3 2026 results, 5 November 2026. https://www.globaldatinginsights.com/featured/bumble-q3-2026-results/
8. Match Group, third-quarter 2026 results release, 2 November 2026. https://finviz.com/news/413561/match-group-announces-third-quarter-results
9. Tyson et al., arXiv preprint (abstract), 7 July 2016. https://arxiv.org/abs/1607.01952
10. Engadget, Tinder drops Elo, 18 March 2019. https://www.engadget.com/2019-03-18-tinder-dumps-desirability-scores.html
11. TechCrunch, The Game Game, 1 April 2025. https://techcrunch.com/2025/04/01/tinders-new-ai-powered-game-assesses-your-flirting-skills
12. TechCrunch, Tinder Chemistry, 5 November 2025. https://techcrunch.com/2025/11/05/tinder-to-use-ai-to-get-to-know-users-tap-into-their-camera-roll-photos/
13. eWeek, Tinder AI matchmaking update, 13 March 2026. https://www.eweek.com/news/tinder-ai-matchmaking-update/
14. Hinge, "Convo Starters", 8 December 2025. https://hinge.co/newsroom/convo-starters
15. TechCrunch, Hinge Most Compatible, 11 July 2018. https://techcrunch.com/2018/07/11/hinge-employs-new-algorithm-to-find-your-most-compatible-match-for-you/
16. Hinge, "Prompt Feedback", 15 January 2025. https://hinge.co/press/prompt-feedback
17. Hinge, "Friend's Take", 15 July 2026. https://hinge.co/newsroom/friends-take
18. TechCrunch, Bumble Opening Moves, 30 April 2024. https://techcrunch.com/2024/04/30/bumbles-opening-move-feature-takes-the-pressure-off-women-to-come-up-with-a-new-message-every-time/
19. TechCrunch, Bumble AI profile tools, 26 February 2026. https://techcrunch.com/2026/02/26/bumble-adds-ai-powered-photo-feedback-and-profile-guidance-tools
20. TechCrunch, Bumble Bee, 12 March 2026. https://techcrunch.com/2026/03/12/bumble-introduces-an-ai-dating-assistant-bee/
21. Match Group, Q3 2026 earnings call transcript, 2 November 2026. https://www.webull.com/news/15858144823239680
22. Match Group, survey on AI and romance, 18 June 2026. https://mtch.com/news/ai-is-everywhere-romance-is-still-off-limits/
23. New York Times (E. Tan), reprinted by NZ Herald, November 2024. https://nzherald.co.nz/lifestyle/are-ai-clones-the-future-of-dating-i-tried-them-for-myself/AHMC7XEST5FOTB7VRTJYDKQAEI
24. Slashdot summary of CNN, 28 December 2024. https://tech.slashdot.org/story/24/12/28/0652238
25. 5280, "I tried new AI dating app Volar", 3 April 2024. https://5280.com/i-tried-new-ai-dating-app-volar/
26. TIME, AI and dating, 14 December 2023. https://time.com/6457597/ai-dating/
27. TechCrunch, Teaser AI, 9 June 2023. https://techcrunch.com/?p=2556233
28. TechCrunch, Ditto, 6 August 2026. https://techcrunch.com/?p=3150667
29. CBS San Francisco, Ditto, 21 August 2026. https://www.cbsnews.com/sanfrancisco/news/bay-area-startup-ditto-ai-dating-app/
30. TechCrunch, Known, 19 December 2025. https://techcrunch.com/2025/12/19/known-uses-voice-ai-to-help-you-go-on-more-in-person-dates
31. SFist, Known, 6 May 2026. https://sfist.com/2026/05/06/new-ai-dating-app-out-of-sf-says-half-its-matches-say-yes-to-real-dates/
32. Global Dating Insights, Amata, 6 October 2025. https://www.globaldatinginsights.com/featured/ai-dating-startup-amata-launches-with-6m-in-funding/
33. TechCrunch, Sitch, 25 June 2025. https://techcrunch.com/2025/06/25/sitch-wants-to-fuse-human-personality-and-ai-for-matchmaking
34. TechCrunch, Overtone, 9 December 2025. https://techcrunch.com/2025/12/09/hinge-ceo-steps-down-to-launch-overtone-an-ai-dating-app
35. Dexerto, 11 November 2026. https://www.dexerto.com/entertainment/tinder-and-hinge-ban-ai-agents-from-running-profiles-and-dating-for-you-3427393/ (also Global Dating Insights, 6 November 2026: https://www.globaldatinginsights.com/featured/match-group-ai-agents-tinder-hinge/)
36. TechCrunch, "Go on, let bots date other bots", 12 May 2024. https://techcrunch.com/2024/05/12/go-on-let-bots-date-other-bots
37. NBC News, the concierge remark, 10 May 2024. https://www.nbcnews.com/tech/internet/ai-personas-are-future-dating-bumble-founder-says-many-arent-buying-rcna151738
38. Google Play listing for Echoes, read 30 November 2026. https://play.google.com/store/apps/details?id=com.theechoes.app
39. WIRED, Pixel Societies, 13 April 2026 (read via mirror). https://wirednews.pages.dev/story/ai-agents-are-coming-for-your-dating-life-next
40. AFP via CP24, 13 February 2026. https://www.cp24.com/news/world/2026/02/13/hot-bots-ai-agents-create-surprise-dating-accounts-for-humans/
41. Joel, S., Eastwick, P. W., & Finkel, E. J. (2017). Is romantic desire predictable? Machine learning applied to initial romantic attraction. Psychological Science, 28(10), 1478–1489. https://doi.org/10.1177/0956797617714580
42. Finkel, E. J., Eastwick, P. W., Karney, B. R., Reis, H. T., & Sprecher, S. (2012). Online dating: A critical analysis from the perspective of psychological science. Psychological Science in the Public Interest, 13(1), 3–66. https://doi.org/10.1177/1529100612436522
43. Eastwick, P. W., et al. (2025; online 2024). A worldwide test of the predictive validity of ideal partner preference matching. Journal of Personality and Social Psychology, 128(1), 123–146. https://doi.org/10.1037/pspp0000524
44. Matz, S. C., Peters, H., Cerf, M., Grunenberg, E., Eastwick, P. W., Back, M. D., & Finkel, E. J. (2024, rev. 2025). Can large language models detect verbal indicators of romantic attraction? Preprint. https://arxiv.org/abs/2407.10989
45. Ramirez, A., Sumner, E. M. (Bryant), Fleuriet, C., & Cole, M. (2015). When online dating partners meet offline: The effect of modality switching on relational communication between online daters. Journal of Computer-Mediated Communication, 20(1), 99–114. https://doi.org/10.1111/jcc4.12101
46. Ramirez, A., & Zhang, S. (2007). When online meets offline: The effect of modality switching on relational communication. Communication Monographs, 74(3), 287–310. https://doi.org/10.1080/03637750701543493
47. Jonason, P. K., Garcia, J. R., Webster, G. D., Li, N. P., & Fisher, H. E. (2015). Relationship dealbreakers: Traits people avoid in potential mates. Personality and Social Psychology Bulletin, 41(12), 1697–1711. https://doi.org/10.1177/0146167215609064
48. Joel, S., Teper, R., & MacDonald, G. (2014). People overestimate their willingness to reject potential romantic partners by overlooking their concern for other people. Psychological Science, 25(12), 2233–2240. https://doi.org/10.1177/0956797614552828
49. Aron, A., Melinat, E., Aron, E. N., Vallone, R. D., & Bator, R. J. (1997). The experimental generation of interpersonal closeness: A procedure and some preliminary findings. Personality and Social Psychology Bulletin, 23(4), 363–377. https://doi.org/10.1177/0146167297234003
50. Sprecher, S., Treger, S., Wondra, J. D., Hilaire, N., & Wallpe, K. (2013). Taking turns: Reciprocal self-disclosure promotes liking in initial interactions. Journal of Experimental Social Psychology, 49(5), 860–866. https://doi.org/10.1016/j.jesp.2013.03.017
51. Huang, K., Yeomans, M., Brooks, A. W., Minson, J., & Gino, F. (2017). It doesn't hurt to ask: Question-asking increases liking. Journal of Personality and Social Psychology, 113(3), 430–452. https://doi.org/10.1037/pspi0000097
52. Kluger, A. N., & Malloy, T. E. (2019). Question asking as a dyadic behavior. Journal of Personality and Social Psychology, 117(6), 1127–1138. https://doi.org/10.1037/pspi0000156; and Yeomans, M., Brooks, A. W., Huang, K., Minson, J., & Gino, F. (2019). It helps to ask: The cumulative benefits of asking follow-up questions. Journal of Personality and Social Psychology, 117(6), 1139–1144. https://doi.org/10.1037/pspi0000220
53. Schrodt, P., Witt, P. L., & Shimkowski, J. R. (2014). A meta-analytical review of the demand/withdraw pattern of interaction and its associations with individual, relational, and communicative outcomes. Communication Monographs, 81(1), 28–58. https://doi.org/10.1080/03637751.2013.813632
54. Carrère, S., & Gottman, J. M. (1999). Predicting divorce among newlyweds from the first three minutes of a marital conflict discussion. Family Process, 38(3), 293–301. https://doi.org/10.1111/j.1545-5300.1999.00293.x
55. Heyman, R. E., & Smith Slep, A. M. (2001). The hazards of predicting divorce without crossvalidation. Journal of Marriage and Family, 63(2), 473–479. https://doi.org/10.1111/j.1741-3737.2001.00473.x
56. Kim, H. K., Capaldi, D. M., & Crosby, L. (2007). Generalizability of Gottman and colleagues' affective process models of couples' relationship outcomes. Journal of Marriage and Family, 69(1), 55–72. https://doi.org/10.1111/j.1741-3737.2006.00343.x
57. Pronk, T. M., & Denissen, J. J. A. (2020). A rejection mind-set: Choice overload in online dating. Social Psychological and Personality Science, 11(3), 388–396. https://doi.org/10.1177/1948550619866189
58. D'Angelo, J. D., & Toma, C. L. (2017; online 2016). There are plenty of fish in the sea: The effects of choice overload and reversibility on online daters' satisfaction with selected partners. Media Psychology, 20(1), 1–27. https://doi.org/10.1080/15213269.2015.1121827
59. Jakesch, M., French, M., Ma, X., Hancock, J. T., & Naaman, M. (2019). AI-mediated communication: How the perception that profile text was written by AI affects trustworthiness. Proceedings of CHI 2019. https://doi.org/10.1145/3290605.3300469
60. Hohenstein, J., Kizilcec, R. F., DiFranzo, D., Aghajari, Z., Mieczkowski, H., Levy, K., Naaman, M., Hancock, J., & Jung, M. F. (2023). Artificial intelligence in communication impacts language and social relationships. Scientific Reports, 13, 5487. https://doi.org/10.1038/s41598-023-30938-9
61. Claessens, S., Veitch, P., & Everett, J. A. C. (2025). Negative perceptions of outsourcing to artificial intelligence. Computers in Human Behavior, 108894. https://doi.org/10.1016/j.chb.2025.108894
62. Park, J. S., Zou, C. Q., Kamphorst, J., Egan, N., Shaw, A., Hill, B. M., Cai, C., Morris, M. R., Liang, P., Willer, R., & Bernstein, M. S. (2024; v4 November 2026). AI simulations grounded in rich self-reports increase accuracy and reduce distortion (v1 title: Generative agent simulations of 1,000 people). Preprint. https://arxiv.org/abs/2411.10109
63. Peng, T., Gui, G., Brucks, M., et al., & Toubia, O. (2025; v5 April 2026). Digital twins as funhouse mirrors: Five key distortions. Preprint. https://arxiv.org/abs/2509.19088
64. Shang, H., Yan, Z., & Liu, X. (2025). Love first, know later: Persona-based romantic compatibility through LLM text world engines. NeurIPS 2025 Workshop on LLM Persona Modeling. https://arxiv.org/abs/2512.11844
65. Sharma et al. (2023). Towards understanding sycophancy in language models. Preprint. https://arxiv.org/abs/2310.13548
66. Zhou et al. (2024). SOTOPIA: Interactive evaluation for social intelligence in language agents. ICLR. https://arxiv.org/abs/2310.11667
67. Lee, P. Y. K., Ma, N. F., Kim, I.-J., & Yoon, D. (2023). Speculating on risks of AI clones to selfhood and relationships: Doppelganger-phobia, identity fragmentation, and living memories. Proceedings of the ACM on Human-Computer Interaction, 7(CSCW1). https://doi.org/10.1145/3579524
68. Hinge, 2025 Gen Z report, 19 November 2025. https://hinge.co/newsroom/2025-GenZ-Report
