// Load CSV file
d3.csv("diamonds_filtered.csv").then(data => {
    data.forEach(d => {
        // strings to numbers 
        d.carat = +d.carat;
        d.price = +d.price;
        d.depth = +d.depth; 
    });

    // Explicit order or diamond cuts 
    const cutOrder = ["Fair", "Good", "Very Good", "Premium", "Ideal"];
    const cutColors = {         // color palette across all charts 
        "Fair": "blue",
        "Good": "orange",
        "Very Good": "green",
        "Premium": "red",
        "Ideal": "purple"
    };

    // Shared categorical color scale 
    const color = d3.scaleOrdinal()
        .domain(cutOrder)
        .range(Object.values(cutColors));

    // call all chart functions 
    drawBar(data, cutOrder, color);            // <-- call drawBar function
    drawGroupedBar(data, "clarity");        // <-- call drawHeatmap function; default "clarity"
    drawScatter(data, color);        // <-- call drawScatter function (carat vs price)
    drawScatterDepth(data, color);   // <-- call drawScatterDepth function (depth vs price)


    // Label for dropdown
    d3.select("#controls").append("label")
        .text(" Group Heatmap by: ")
        .style("margin-right", "8px");

    // Dropdown for heatmap grouping 
    d3.select("#groupBy").on("change", function() {
        const selected = d3.select(this).property("value");
        drawGroupedBar(data, selected);    // redraw heatmap with selected grouping
    });

    // Shared legend for both scatter plots
    const svgLegend = d3.select("#legend").append("svg")
        .attr("width", 500)
        .attr("height", 60);

    const legend = svgLegend.append("g") 
        .attr("transform", "translate(20,20)");

    cutOrder.forEach((c, i) => {
        const gLegend = legend.append("g")
            .attr("transform", `translate(${i * 100}, 0)`); // hor. layout

        gLegend.append("rect")
            .attr("width", 12)
            .attr("height", 12)
            .attr("fill", color(c));
        
        gLegend.append("text")
            .attr("x", 18)
            .attr("y", 10)
            .text(c)
            .style("font-size", "12px")
            .attr("alignment-baseline", "middle");
    });
});

// regression equation annotation helper
function annotateRegression(svg, x, y, slope, intercept, xDomain) {
    svg.append("text")
        .attr("x", x(xDomain[1]))
        .attr("y", y(slope * xDomain[1] + intercept) - 10)
        .attr("text-anchor", "end")
        .style("font-size", "12px")
        .style("fill", "darkred")
        .text(`y = ${slope.toFixed(2)}x + ${intercept.toFixed(0)}`);
} 

// Add subtitle helper
function addSubtitle(svg, width, height, text) {
    svg.append("text")
        .attr("x", width / 2)
        .attr("y", height - 35)
        .attr("text-anchor", "middle")
        .style("font-size", "12px")
        .text(text);
}

function drawBar(data, cutOrder, color) {
    const margin = {top: 30, right: 20, bottom: 60, left: 80};
    const width = 500, height = 380;
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    // Create SVG canvas in #bar div
    const svg = d3.select("#bar").append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)  // defines internal coord. sys.
        .attr("preserveAspectRatio", "xMidYMid meet"); // keep aspect ratio
    
    // shift group margins
    const g = svg.append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    
    // chart title 
    svg.append("text")
        .attr("x", width / 2)           // center hor.
        .attr("y", margin.top / 2)      // put near top margin
        .attr("text-anchor", "middle")  // center text
        .style("font-size", "16px")
        .style("font-weight", "bold")
        .text("Distribution of Diamonds by Cut");

    // tooltip selection 
    const tip = d3.select("#tooltip");

    // Aggregate counts by cut
    const counts = d3.rollups(data, v => v.length, d => d.cut)
        .map(([cut, count]) => ({ cut, count }));
    
    // x scale: scale ordered by cutOrder
    const x = d3.scaleBand()
        .domain(cutOrder.filter(c => counts.some(d => d.cut === c))) // only cuts present in data
        .range([0, innerW])
        .padding(0.2);                                    // space between bars

    // y scale: counts 
    const y = d3.scaleLinear()
        .domain([0, d3.max(counts, d => d.count)]).nice()  // from 0 to max count
        .range([innerH, 0]);                               // invert -> 0 is bottom

    // draw x-axis 
    g.append("g")
        .attr("transform", `translate(0,${innerH})`)
        .call(d3.axisBottom(x));

    // draw y-axis on left side
    g.append("g")
        .call(d3.axisLeft(y).tickPadding(6));


    // Gridlines (horizontal lines)
    g.append("g")
        .attr("class", "grid")
        .call(d3.axisLeft(y).tickSize(-innerW).tickFormat(""))
        .selectAll("line")
        .attr("stroke", "#ccc")
        .attr("stroke-dasharray", "2,2"); // dashed lines
        

    // x-axis label 
    svg.append("text")
        .attr("x", width / 2)           // center hor.
        .attr("y", height - 10)          // near bottom of svg
        .attr("text-anchor", "middle")  // center txt
        .style("font-size", "14px")
        .text("Cut Category"); 
    
    // y-axis label 
    svg.append("text")
        .attr("transform", "rotate(-90)")   // rotate vert.
        .attr("x", -height /2)              // center on y-axis
        .attr("y", 20)                      // tad to the left
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .text("Number of Diamonds");

    // draw bars/rectangles 
    g.selectAll("rect.bar")
        .data(counts.sort((a, b) => cutOrder.indexOf(a.cut) - cutOrder.indexOf(b.cut)))                               // bind data
        .join("rect")                               // create rectangles
        .attr("class", "bar")
        .attr("x", d => x(d.cut))                   // hor. position
        .attr("y", d => y(d.count))                 // ver. position 
        .attr("width", x.bandwidth())               // bar width
        .attr("height", d => innerH - y(d.count))   // bar height
        .attr("fill", d => color(d.cut))                  // bar color
        // tooltip (in html too)
        .on("mouseover", function(event, d) {
            d3.select(this)
                .attr("stroke", "black")           // highlight bar
                .attr("stroke-width", 2);
            tip.style("opacity", 1)                 // show tooltip
                .html(`Cut: ${d.cut}<br>Count: ${d.count}`);
        })
        .on("mousemove", function(event) {
            tip.style("left", (event.pageX + 10) + "px")    // move with mouse
                .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseout", function() {
            d3.select(this)
                .attr("stroke", null); // reset color
            tip.style("opacity", 0);                   // hide tooltip
        });

    // add value lables above bars 
    g.selectAll("text.bar-label")
        .data(counts)
        .join("text")
        .attr("class", "bar-label")
        .attr("x", d => x(d.cut) + x.bandwidth() / 2)  // center above bar
        .attr("y", d => y(d.count) - 6)                // slightly above bar
        .attr("text-anchor", "middle")                 // center text
        .style("font-size", "12px")
        .style("fill", "#333")
        .text(d => d.count);                           // show count value

    // bar with max count
    const maxBar = counts.reduce((a, b) => a.count > b.count ? a : b);

    // text above max bar
    g.append("text")
        .attr("x", x(maxBar.cut) + x.bandwidth() / 2)  // center above 
        .attr("y", y(maxBar.count) - 20)               // tad above bar
        .attr("text-anchor", "middle")                 // center text
        .style("font-size", "12px")
        .style("font-weight", "bold")
        .style("fill", "darkred")
        .text("Most common cut");

    // add subtitle 
    svg.append("text")
        .attr("x", width / 2)
        .attr("y", height - 25)
        .attr("text-anchor", "middle")
        .style("font-size", "12px")
        .style("fill", "#555")
        .text("Ideal and Premium cuts typically dominate the distribution.");

}

function drawGroupedBar(data, groupBy = "clarity") {
  // Clear previous chart
  d3.select("#grouped-bar-chart").selectAll("*").remove();

  // Fixed cut order
  const cuts = ["Fair", "Good", "Very Good", "Premium", "Ideal"];
  const groups = Array.from(new Set(data.map(d => d[groupBy])))
    .filter(v => v != null && v !== "");

  // Layout
  const margin = { top: 40, right: 150, bottom: 80, left: 80 };
  const width = 1200, height = 850;
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  // SVG canvas
  const svg = d3.select("#grouped-bar-chart").append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("preserveAspectRatio", "xMidYMid meet")
    .style("width", "100%")
    .style("height", "auto");

  const g = svg.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  // Aggregate avg price per carat
  const nested = d3.rollup(
    data,
    v => d3.mean(v, d => d.price / d.carat),
    d => d.cut,
    d => d[groupBy]
  );

  // Scales
  const x0 = d3.scaleBand().domain(cuts).range([0, innerW]).padding(0.2);
  const x1 = d3.scaleBand().domain(groups).range([0, x0.bandwidth()]).padding(0.05);
  const y = d3.scaleLinear()
    .domain([0, d3.max(cuts, cut => d3.max(groups, group => nested.get(cut)?.get(group) || 0))])
    .nice()
    .range([innerH, 0]);

  const color = d3.scaleOrdinal().domain(groups).range(d3.schemeTableau10);

  // Axes
  g.append("g")
    .attr("transform", `translate(0,${innerH})`)
    .call(d3.axisBottom(x0))
    .selectAll("text")
    .style("font-size", "16px");

  g.append("g")
    .call(d3.axisLeft(y))
    .selectAll("text")
    .style("font-size", "16px");

  // Bars
  g.selectAll("g.cut")
    .data(cuts)
    .join("g")
    .attr("class", "cut")
    .attr("transform", d => `translate(${x0(d)},0)`)
    .selectAll("rect")
    .data(cut => groups.map(group => ({
      cut,
      group,
      value: nested.get(cut)?.get(group) || 0
    })))
    .join("rect")
    .attr("x", d => x1(d.group))
    .attr("y", d => y(d.value))
    .attr("width", x1.bandwidth())
    .attr("height", d => innerH - y(d.value))
    .attr("fill", d => color(d.group));

  // Title
  svg.append("text")
    .attr("x", width / 2)
    .attr("y", margin.top / 2)
    .attr("text-anchor", "middle")
    .style("font-size", "30px")
    .style("font-weight", "bold")
    .text(`Avg Price per Carat by Cut and ${groupBy.charAt(0).toUpperCase() + groupBy.slice(1)}`);


  // X-axis label
  svg.append("text")
    .attr("x", width / 2 - 30)
    .attr("y", height - margin.bottom / 2 + 10)
    .attr("text-anchor", "middle")
    .style("font-size", "30px")
    .text("Cut");

  // Y-axis label
  svg.append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2 + 35)
    .attr("y", 20)
    .attr("text-anchor", "middle")
    .style("font-size", "30px")
    .text("Avg Price per Carat ($)");

  // Legend inside chart group
  const legend = svg.append("g")
    .attr("transform", `translate(${width - margin.right + 20},  ${margin.top})`);

  groups.forEach((group, i) => {
    const lg = legend.append("g")
        .attr("transform", `translate(0, ${i * 35})`);
    
    lg.append("rect")
        .attr("width", 22)
        .attr("height", 22)
        .attr("fill", color(group));
    
    lg.append("text")
    .attr("x", 28)
    .attr("y", 20)
    .text(group)
    .style("font-size", "22px");
  });
}

function drawScatter(data, color) {
    // Chart layout (margins & overall size)
    const margin = {top: 50, right: 20, bottom: 60, left: 100};
    const width = 560, height = 560;
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    // Define scales
    const x = d3.scaleLinear()
        .domain(d3.extent(data, d => d.carat)).nice()  // min -> max carat
        .range([0, innerW]);                    // chart width

    const y = d3.scaleLinear()
        .domain(d3.extent(data, d => d.price))  // min -> max price
        .range([innerH, 0]);                    // chart height (inverted)

    
    const svg = d3.select("#scatter").append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)  // defines internal coord. sys.
        .attr("preserveAspectRatio", "xMidYMid meet"); // keep aspect ratio

    
    const g = svg.append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    // Draw axes
    g.append("g")
        .attr("transform", `translate(0,${innerH})`)
        .call(d3.axisBottom(x));
    g.append("g")
        .call(d3.axisLeft(y).tickPadding(8));
    
    // Draw points
    g.selectAll("circle")
        .data(data)                          // bind data
        .join("circle")                      // create circles
        .attr("cx", d => x(d.carat))         // x pos
        .attr("cy", d => y(d.price))         // y pos
        .attr("r", 3)                        // radius
        .attr("fill", d => color(d.cut))     // color
        .attr("opacity", 0.7);               // transparency


    // Extract x and y arrays
    const xVals = data.map(d => d.carat);
    const yVals = data.map(d => d.price);
    const { slope, intercept } = linearRegression(xVals, yVals);    // Compute regression
    const xDomain = d3.extent(xVals);       // line endpoint 

    // Add line
    g.append("line")
        .attr("x1", x(xDomain[0]))
        .attr("y1", y(slope * xDomain[0] + intercept))
        .attr("x2", x(xDomain[1]))
        .attr("y2", y(slope * xDomain[1] + intercept))
        .attr("stroke", "black")
        .attr("stroke-width", 2);


    // Regression equation annotation
    svg.append("text")
        .attr("x", width - margin.right)
        .attr("y", margin.top + 20)
        .attr("text-anchor", "end")
        .style("font-size", "12px")
        .style("fill", "darkred")
        .text(`y = ${slope.toFixed(2)}x + ${intercept.toFixed(0)}`);


    // Tooltip (in html too)
    const tip = d3.select("#tooltip");
    g.selectAll("circle")
        .on("mouseover", function(event, d) {
            d3.select(this)
                .attr("stroke", "black")
                .attr("stroke-width", 2);
            tip.style("opacity", 1)
                .html(`Carat: ${d.carat}<br>Price: $${d.price}<br>Cut: ${d.cut}`);
        })
        .on("mousemove", function(event) {
            tip.style("left", (event.pageX + 10) + "px")
                .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseout", function() {
            d3.select(this)
                .attr("r", 3).attr("stroke", null)
            tip.style("opacity", 0);
        });


    // Title and labels
    svg.append("text")
        .attr("x", width / 2)           // center hor.
        .attr("y", margin.top / 2)      // put near top margin
        .attr("text-anchor", "middle")  // center text
        .style("font-size", "16px")
        .style("font-weight", "bold")
        .text("Diamond Price vs. Carat");

    svg.append("text")
        .attr("x", width / 2)           // center hor.
        .attr("y", height - 15)         // near bottom of svg
        .attr("text-anchor", "middle")  // center txt
        .style("font-size", "14px")
        .text("Carat");

    svg.append("text")
        .attr("transform", "rotate(-90)")   // rotate vert.
        .attr("x", -height /2)              // center on y-axis
        .attr("y", 20)                      // tad to the left
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .text("Price ($)");

    // subtitle guiding interpretation
    svg.append("text")
        .attr("x", width / 2)
        .attr("y", height - 35)
        .attr("text-anchor", "middle")
        .style("font-size", "12px")
        .style("fill", "#555")
        .text("Trend: higher carat generally leads to higher price.");
}


function drawScatterDepth(data, color) {
    // Chart layout
    const margin = { top: 50, right: 20, bottom: 60, left: 100};
    const width = 560, height = 560;
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    // Scales 
    const x = d3.scaleLinear()
        .domain(d3.extent(data, d => d.depth)).nice()  // min -> max depth
        .range([0, innerW]);

    const y = d3.scaleLinear()
        .domain(d3.extent(data, d => d.price)).nice()  // min -> max price
        .range([innerH, 0]);

    // SVG canvas 
    const svg = d3.select("#scatterDepth").append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("preserveAspectRatio", "xMidYMid meet");

    const g = svg.append("g")
        .attr("transform", `translate(${margin.left}, ${margin.top})`);
        

    // Axes 
    g.append("g")
        .attr("transform", `translate(0, ${innerH})`)
        .call(d3.axisBottom(x));

    g.append("g")
        .call(d3.axisLeft(y).tickPadding(8));

    // Points
    g.selectAll("circle")
        .data(data)
        .join("circle")
        .attr("cx", d => x(d.depth))
        .attr("cy", d => y(d.price))
        .attr("r", 3)
        .attr("fill", d => color(d.cut))
        .attr("opacity", 0.7);
 
// Extract x and y arrays for regression
const xVals = data.map(d => d.depth);   
const yVals = data.map(d => d.price);
const { slope, intercept } = linearRegression(xVals, yVals);    // Compute regression
const xDomain = d3.extent(xVals);   // Line endpoints (based on depth domain)


// Add regression line
g.append("line")
    .attr("x1", x(xDomain[0]))
    .attr("y1", y(slope * xDomain[0] + intercept))
    .attr("x2", x(xDomain[1]))
    .attr("y2", y(slope * xDomain[1] + intercept))
    .attr("stroke", "black")
    .attr("stroke-width", 2);

 
// Regression equation annotation
svg.append("text")
        .attr("x", width - margin.right)
        .attr("y", margin.top + 20)
        .attr("text-anchor", "end")
        .style("font-size", "12px")
        .style("fill", "darkred")
        .text(`y = ${slope.toFixed(2)}x + ${intercept.toFixed(0)}`);


    // Tooltip
    const tip = d3.select("#tooltip");
    g.selectAll("circle")
        .on("mouseover", function(event, d) {
            d3.select(this)
                .attr("stroke", "black")
                .attr("stroke-width", 2);
            tip.style("opacity", 1)
                .html(`Depth: ${d.depth}<br>Price: $${d.price}<br>Cut: ${d.cut}`);
        })
        .on("mousemove", function(event) {
            tip.style("left", (event.pageX + 10) + "px")
                .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseout", function() {
            d3.select(this)
                .attr("stroke", null)
                .attr("stroke-width", null);
            tip.style("opacity", 0);
        });


    // Title and labels
    svg.append("text")
        .attr("x", width / 2)
        .attr("y", margin.top / 2)
        .attr("text-anchor", "middle")
        .style("font-size", "16px")
        .style("font-weight", "bold")
        .text("Diamond Price vs. Depth");

    svg.append("text")
        .attr("x", width / 2)
        .attr("y", height - 15)
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .text("Depth (%)");

    svg.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -height / 2)
        .attr("y", 20)
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .text("Price ($)");

}

function linearRegression(x, y) {
  const n = x.length;
  const xMean = d3.mean(x);
  const yMean = d3.mean(y);
  const slope = d3.sum(x.map((xi, i) => (xi - xMean) * (y[i] - yMean))) /
                d3.sum(x.map(xi => (xi - xMean) ** 2));
  const intercept = yMean - slope * xMean;
  return { slope, intercept };
}

function drawBubble(data, groupBy = "clarity", cutOrder, color) {
  // Clear previous chart
  d3.select("#bubble-chart").selectAll("*").remove();

  // Categories for y-axis (clarity or color depending on dropdown)
  const groups = Array.from(new Set(data.map(d => d[groupBy])))
    .filter(v => v != null && v !== "");

  const cuts = cutOrder;

  const width = 900, height = 650;
  const margin = { top: 40, right: 40, bottom: 80, left: 100 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const svg = d3.select("#bubble-chart").append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("preserveAspectRatio", "xMidYMid meet")
    .style("width", "100%")
    .style("height", "auto");

  const g = svg.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  // Scales
  const x = d3.scaleBand().domain(cuts).range([0, innerW]).padding(0.2);
  const y = d3.scaleBand().domain(groups).range([innerH, 0]).padding(0.2);

  // Aggregate avg price per carat
  const nested = d3.rollup(
    data,
    v => d3.mean(v, d => d.price / d.carat),
    d => d.cut,
    d => d[groupBy]
  );

  const maxVal = d3.max(cuts, cut => d3.max(groups, group => nested.get(cut)?.get(group) || 0));
  const rScale = d3.scaleSqrt().domain([0, maxVal]).range([0, 40]); // bubble radius

  // Axes
  g.append("g")
    .attr("transform", `translate(0,${innerH})`)
    .call(d3.axisBottom(x))
    .selectAll("text")
    .style("font-size", "14px");

  g.append("g")
    .call(d3.axisLeft(y))
    .selectAll("text")
    .style("font-size", "14px");

  // Bubbles
  cuts.forEach(cut => {
    groups.forEach(group => {
      const value = nested.get(cut)?.get(group) || 0;
      g.append("circle")
        .attr("cx", x(cut) + x.bandwidth()/2)
        .attr("cy", y(group) + y.bandwidth()/2)
        .attr("r", rScale(value))
        .attr("fill", color(cut))
        .attr("opacity", 0.7);
    });
  });

  // Title
  svg.append("text")
    .attr("x", width/2)
    .attr("y", margin.top/2)
    .attr("text-anchor", "middle")
    .style("font-size", "22px")
    .style("font-weight", "bold")
    .text(`Bubble Chart: Avg Price per Carat by Cut × ${groupBy.charAt(0).toUpperCase() + groupBy.slice(1)}`);

  // Axis labels
  svg.append("text")
    .attr("x", width/2)
    .attr("y", height - 10)
    .attr("text-anchor", "middle")
    .style("font-size", "18px")
    .text("Cut");

  svg.append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -height/2)
    .attr("y", 20)
    .attr("text-anchor", "middle")
    .style("font-size", "18px")
    .text(groupBy.charAt(0).toUpperCase() + groupBy.slice(1));
}