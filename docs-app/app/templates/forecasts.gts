import GuideStatus from 'docs-app/components/guide-status'

/** The delivery forecast and the check of the ranges (FR-24, FR-25). */
<template>
  <article class='guide-prose'>
    <h1>Forecasts and the range check</h1>
    <GuideStatus @state='In progress'>
      The forecast panel is on the stick over issues, behind the flag tracker.issue-stick. The
      forecasts of the cycles and the insights are not built.
    </GuideStatus>

    <h2>The forecast</h2>
    <p>
      The forecast turns what is left of a plan, a project or a cycle into a length of time. Each
      run of the engine draws:
    </p>
    <ul>
      <li>the points of each item, from its three estimates;</li>
      <li>the build time of a point, from the history of the team;</li>
      <li>a ship time, from the merge to Live.</li>
    </ul>
    <p>
      The forecast says days or weeks, and no date. For example: "lands in 1.5 to 4.5 weeks, most
      likely 2.5". A team needs 20 Live issues before Kiln gives a forecast.
    </p>

    <h2>The forecast panel</h2>
    <p>
      The stick of a project or a cycle has the Forecast panel of the Plan board. It shows:
    </p>
    <ul>
      <li>when what is left lands, for example "What is left lands in 1 to 2.5 weeks, most likely
        1.5";</li>
      <li>the build time of a point and the ship time of your team, from its Live issues;</li>
      <li>where the plan ends in the 2,000 runs, as bars from the 1st to the 99th percentile;</li>
      <li>the chance to land in 1 week, 2 weeks, and so on;</li>
      <li>the item that sets the span most often.</li>
    </ul>

    <h2>The range check</h2>
    <p>
      The range of an issue is right when its real difficulty is inside the minimum and the maximum.
      For each team and size, Kiln shows how often an issue landed inside its range, and how wide
      the ranges are. The target is 80%.
    </p>
    <p>
      For example: 37 of 50 Live issues of the team KLN landed inside their range. Kiln shows 74%,
      and the target of 80%. The ranges of the team are too narrow.
    </p>
    <p>
      Next to a new estimate, Kiln shows the build times of past issues of the same size. That helps
      you choose the range.
    </p>
  </article>
</template>
