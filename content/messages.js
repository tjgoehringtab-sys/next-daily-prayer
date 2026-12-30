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
    text: "From January 1 through February 14, we’re setting aside a few minutes each day to read Scripture, pray, and take a practical step of faith. Come back here each day for that day’s reading."
  },
  afterEnd: {
    eyebrow: "Thank you for praying",
    title: "Thank you for praying with us.",
    text: "The 45-day NEXT devotional is complete. Keep praying for NEXT, and revisit any day from the list below."
  },
  // Section headings on each day's page
  labels: {
    thought: "Today’s Thought",
    practice: "Put It Into Practice",
    prayer: "Pray for Bedrock"
  },
  prayerPointsTitle: "Join us in praying",
  prayerPoints: [
    "That our church would move forward together with faith, unity, and expectation.",
    "For every person who will be impacted through this vision, from Sarasota to the ends of the earth.",
    "That every family would seek God about making a three-year NEXT commitment."
  ]
};
