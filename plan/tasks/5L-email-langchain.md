# 5L: Ask LangChain for their blessing [you]

**Needs:** 3I, 4D, 5E
**Implements:** plan/spec/disclaimer.md ("LangChain's blessing"), plan/spec/scope.md (open question)
**Who:** the owner sends the email; an agent prepares it and records the answer
**Status:** ready

## Goal
LangChain knows about the site before it is shared widely, and has been asked about its name, its questions and possible donations. If they object to something, changing it now is still cheap.

## What LangChain publishes
Read on their own pages on December 16, 2026. Check it again before sending, without putting the owner's name or address into a search.
- **The exam** is called "LangChain Certified Agent Engineer": 40 questions, 28 right to pass, and four equally weighted sections.
- **Contacts:** `press@langchain.dev`, on the [brand assets page](https://www.langchain.com/brand-assets) under "Need something that isn't here?", and `legal@langchain.dev`, for legal notices, in their [terms of service](https://www.langchain.com/standard-terms-of-service). Questions about taking the exam go to a ticket system instead, which isn't the place for this.
- **The name:** no page says whether another site may use it. The brand assets page is only about logos, which this site never uses.
- **Course content:** the terms cover LangSmith, and say nothing about LangChain Academy.

## Decisions
The owner agreed to these:
- **Send it now,** although the questions aren't finished. The answer matters most before hundreds of them are written, and the email says what state the site is in.
- **To `press@langchain.dev`, with `legal@langchain.dev` in copy.**
- **No answer isn't a yes.** Send one reminder after two weeks. If there's still no answer, record that. The site stays up with its disclaimer, and donations stay off.

## The email
A draft. The owner rewrites it in their own words.

> **Subject:** Unofficial practice quiz for your certification: may I use the name?
>
> Hello,
>
> I'm studying for the LangChain Certified Agent Engineer exam and built a free practice quiz for it as a personal project: https://langchain-quiz.com
>
> The site says on every page that it is unofficial and has no connection with LangChain. It doesn't use your logo, and no question comes from the real exam. It is still under construction, and the questions are not finished yet.
>
> Before I share it widely, I'd like to ask if you are happy with three things:
> 1. the name "LangChain" in the site's name and address
> 2. questions based on the content of LangChain Academy, which I write from my own course notes with help from an AI model
> 3. one day, optional donations that only help to pay for the servers
>
> If you'd like anything changed, please tell me and I'll change it.
>
> Thank you,
> \<your name\>

## Steps
1. Check that the live site works, and that everything the email says about it is true.
2. Read the pages above again, and correct the contacts and the draft if something changed.
3. **Owner:** change the email as you like, and send it from your own address. The agent never sends it.
4. Record in plan/spec/disclaimer.md, under "LangChain's blessing", the date and what was asked. The repository is public, so leave out names, addresses and quotes from their reply.
5. When an answer comes, record what it means for each of the three questions, and remove the open question from plan/spec/scope.md. Add a task for anything that must change, such as a new name: the domain is one Terraform variable (`infra/variables.tf`), and the site's name is in `frontend/src/shared/disclaimer.ts`.

The task is finished once the email is sent. The answer can take weeks, so add a task for it: "Record LangChain's answer".

## Out of scope
- Changing the name or the disclaimer. That is a new task if LangChain asks for it.
- Sharing the site widely, and setting up donations

## Done when
- The owner has sent the email.
- plan/spec/disclaimer.md says when, and what was asked.
