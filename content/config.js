/*
  NEXT Daily Prayer — site settings
  ---------------------------------------------------------------------------
  This is the only file you need for dates, links, and optional sections.
  Text in quotes can be edited freely. Dates use the format YYYY-MM-DD.
  Nothing in this file is secret: it is downloaded by every visitor, so never
  put passwords, API keys, or private contact details here.
*/

window.NEXT_CONFIG = {

  // The first devotional appears on this date (Eastern Time).
  // Before this date, visitors see a "We begin praying together on…" card.
  campaignStartDate: "2026-10-17",

  // The day changes at midnight in this time zone. Leave as is.
  timeZone: "America/New_York",

  // What happens after the last scheduled day:
  //   "repeat" — start again with the first devotional (the page never runs out)
  //   "rest"   — show a thank-you message and the list of previous prayers
  afterLastDay: "repeat",

  // The public address of this site, ending in a slash.
  // Used to build share links (for example "https://www.example.org/next/").
  // Leave empty to use whatever address the visitor is on.
  siteUrl: "https://www.mybedrockchurchnextdailyprayer.com/",

  // Bedrock Church's main website. Leave empty to hide the link.
  churchUrl: "https://www.mybedrock.church/",

  // The Bedrock Church app. Each store button shows only when its link is set.
  // Links are the BedrockSRQ app listings published by Bedrock Church, Inc.
  app: {
    show: true,
    name: "BedrockSRQ",
    appStoreUrl: "https://apps.apple.com/us/app/bedrocksrq/id6743930190",
    googlePlayUrl: "https://play.google.com/store/apps/details?id=com.subsplashconsulting.s_VHFB94"
  },

  // Optional giving button. Stays hidden until show is true AND url is set.
  giving: {
    show: false,
    url: "",
    buttonLabel: "Give to NEXT",
    note: "All giving to NEXT is above and beyond regular tithes and offerings."
  },

  // Optional campaign updates. Stays hidden until show is true.
  // Each item: { date: "YYYY-MM-DD", title: "…", text: "…" }
  // The items below are copied from the NEXT booklet so they are ready to
  // review. Confirm the figures (especially "already given") before showing.
  updates: {
    show: false,
    items: [
      {
        date: "",
        title: "The first $3M",
        text: "The estimated cost of the property is $7–8M. We are pushing to raise the first $3M within the next three years. $500K has already been given."
      },
      {
        date: "",
        title: "Our goals",
        text: "Goal 1: a First & Best Offering of $100K. Goal 2: $2.4M in 3-Year Pledge Commitments."
      }
    ]
  },

  // Review mode. While true, the page shows dashed "Draft" notes wherever
  // information is still needed. Set to false before sharing the link.
  showDraftNotes: false
};
