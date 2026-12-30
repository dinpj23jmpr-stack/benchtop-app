# Thai for the ear and for the screen

Write it in Thai from the start. A script translated from English keeps English word order, and viewers hear it.

**Spoken, not written.** Read each line aloud. เพราะ, not เนื่องจาก. แล้ว, not และจากนั้น. ช่วย…ได้, not มีคุณสมบัติในการ. Drop การ- and
ความ- where a verb will do. Leave out ซึ่ง and โดยที่ if a new line can start instead. Address the viewer as คุณ or เรา, one of
them throughout. Use the particle in `config.json` two or three times in a reel, not on every line.

**Terms.** Use the word a Thai student learns, and explain it the first time with what it does, not its Latin root:
"ไมโทคอนเดรีย โรงไฟฟ้าของเซลล์". Spellings are in `assets/glossary.tsv`; add new ones there, which also stops captions from splitting
them. Keep English where Thais say English (DNA, CRISPR, PCR). Common mix-ups that change the meaning:

- ยาปฏิชีวนะ is not ยาแก้อักเสบ, and neither works on a virus.
- เชื้อดื้อยา: the germ resists the drug, not the person.
- การติดเชื้อ is not การอักเสบ. ไวรัส is not แบคทีเรีย.
- ไมโทซิส and ไมโอซิส sound alike: show the word large, and say what it makes.
- ยีน, not จีน. พันธุกรรม is not กรรมพันธุ์ in tone; the first is neutral.
- การหายใจระดับเซลล์ is not breathing.

**For the voice (`say`).** Spell sounds out: เอทีพี, พีเอช, อีโคไล, สองพันยี่สิบสี่, เก้าสิบเปอร์เซ็นต์. The checker stops digits and Latin letters
here. Put a space where a breath belongs: Thai spaces are pauses, not word gaps. Listen for ำ, ร/ล and the tone on loanwords
(เซลล์, โปรตีน, เอนไซม์). If one word comes out wrong, respell it in `say` and leave `show` alone.

**For the screen (`show`).** Thai has no spaces between words, so a bad break is easy to make and looks careless. `|` goes between phrases;
never inside a word, never before ๆ or ครับ, never after ที่, ของ, ก็ or ไม่. Up to about 15 letters, not counting marks above and below.
Quotation marks open with “ and close with ”. Vowels and tone marks stack above the letter, so never tighten line height or letter
spacing. Use only fonts with full Thai marks; Kanit and Mali are bundled.

**Tone.** Curious and exact, a friend who works in a lab. Fun comes from the comparison, not from exaggeration: words such as
ช็อก, สุดสะพรึง and 99% ไม่รู้ cost the trust that a cited science page is built on. Never laugh at the viewer for not knowing.
