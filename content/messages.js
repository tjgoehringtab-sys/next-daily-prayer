/*
  NEXT Daily Prayer — messages shown outside the daily schedule
  ---------------------------------------------------------------------------
  beforeStart  shown before the campaign start date (see content/config.js)
  afterEnd     shown after the last day, only when afterLastDay is "rest"
  {start} is replaced with the start date, e.g. "Sunday, October 4".
  The prayer points come from the "How Should I Respond?" page of the NEXT
  booklet.
*/

window.NEXT_MESSAGES = {
  beforeStart: {
    eyebrow: "Starting soon",
    title: "We begin praying together on {start}.",
    text: "NEXT is Bedrock Church’s next step of faith toward a permanent home. Everything starts with prayer. Come back here each day for a short Scripture, reflection, and prayer."
  },
  afterEnd: {
    eyebrow: "Thank you for praying",
    title: "Thank you for praying with us.",
    text: "Our scheduled daily prayers are complete for now. Keep praying for NEXT, and revisit any day from the list below."
  },
  prayerPointsTitle: "Join us in praying",
  prayerPoints: [
    "That our church would move forward together with faith, unity, and expectation.",
    "For every person who will be impacted through this vision, from Sarasota to the ends of the earth.",
    "That every family would seek God about making a three-year NEXT commitment."
  ]
};
