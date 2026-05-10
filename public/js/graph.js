import API from "./api.js";

const FRAME_COLORS = {
  threat: "#f87171",
  consciousness: "#a78bfa",
  scientific: "#38bdf8",
  spiritual: "#c084fc",
  whistleblower: "#34d399",
  ancient: "#fbbf24",
  breakaway: "#fb923c",
  debunk: "#94a3b8",
  controlled_disclosure: "#f472b6",
  spiritual_capture: "#ef4444",
  commercial: "#d4d4d8",
};

const IC_RADIUS = {
  none_documented: 8,
  peripheral: 12,
  moderate: 18,
  deep: 25,
  active: 32,
};

const EVIDENCE_COLORS = {
  documented: "#34d399",
  credible: "#fbbf24",
  inference: "#fb923c",
  speculative: "#f87171",
};

const TIER_DASH = {
  credentialed_insider: null,
  academic_researcher: null,
  journalist_investigator: "4,2",
  whistleblower: "6,3",
  experiencer: "2,2",
  spiritual_authority: "8,4",
  commercial_promoter: "1,3",
  debunker: "4,4",
  legislator: "8,2",
  military_witness: null,
};

const DIM_OPACITY = 0.08;

let svg, simulation, nodeGroup, linkGroup, labelGroup;
let allNodes = [], allEdges = [];
let activeFilters = { frames: new Set(), depth: "all", evidence: "all" };
let hoveredNode = null;
let onNodeClick = null;

export function setOnNodeClick(fn) {
  onNodeClick = fn;
}

export async function initGraph(container) {
  const data = await API.getGraph();
  allNodes = data.nodes;
  allEdges = data.edges;

  const rect = container.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;

  svg = d3.select(container)
    .append("svg")
    .attr("width", width)
    .attr("height", height);

  const g = svg.append("g");

  svg.call(
    d3.zoom()
      .scaleExtent([0.2, 5])
      .on("zoom", (e) => g.attr("transform", e.transform))
  );

  linkGroup = g.append("g").attr("class", "links");
  nodeGroup = g.append("g").attr("class", "nodes");
  labelGroup = g.append("g").attr("class", "labels");

  const tooltip = document.createElement("div");
  tooltip.id = "tooltip";
  document.body.appendChild(tooltip);

  simulation = d3.forceSimulation()
    .force("link", d3.forceLink().id((d) => d.id).distance(120))
    .force("charge", d3.forceManyBody().strength(-300))
    .force("center", d3.forceCenter(width / 2, height / 2))
    .force("collision", d3.forceCollide().radius((d) => (IC_RADIUS[d.ic_depth] || 10) + 5));

  render();

  window.addEventListener("resize", () => {
    const r = container.getBoundingClientRect();
    svg.attr("width", r.width).attr("height", r.height);
    simulation.force("center", d3.forceCenter(r.width / 2, r.height / 2));
    simulation.alpha(0.1).restart();
  });
}

function render() {
  const visibleNodes = filterNodes(allNodes);
  const visibleIds = new Set(visibleNodes.map((n) => n.id));
  const visibleEdges = allEdges.filter((e) => {
    const sid = typeof e.source === "object" ? e.source.id : e.source;
    const tid = typeof e.target === "object" ? e.target.id : e.target;
    if (!visibleIds.has(sid) || !visibleIds.has(tid)) return false;
    if (activeFilters.evidence !== "all" && e.evidence !== activeFilters.evidence) return false;
    return true;
  });

  // Links
  const links = linkGroup.selectAll("line").data(visibleEdges, (d) => d.id);
  links.exit().remove();
  const linksEnter = links.enter().append("line")
    .attr("stroke-width", 1.5)
    .attr("stroke-opacity", 0.5);
  const allLinks = linksEnter.merge(links)
    .attr("stroke", (d) => EVIDENCE_COLORS[d.evidence] || "#444")
    .attr("stroke-dasharray", (d) => d.evidence === "speculative" || d.evidence === "inference" ? "4,3" : null);

  allLinks
    .on("mouseover", (e, d) => {
      const sid = typeof d.source === "object" ? d.source.id : d.source;
      const tid = typeof d.target === "object" ? d.target.id : d.target;
      const sNode = allNodes.find((n) => n.id === sid);
      const tNode = allNodes.find((n) => n.id === tid);
      const sName = sNode ? sNode.name : sid;
      const tName = tNode ? tNode.name : tid;
      const tt = document.getElementById("tooltip");
      tt.style.display = "block";
      tt.style.maxWidth = "350px";
      tt.innerHTML = `<div class="tt-name">${sName} → ${tName}</div><div class="tt-tier">${(d.relationship || "").replace(/_/g, " ")} · ${d.evidence}</div>${d.description ? `<div style="margin-top:0.3rem;font-size:0.7rem;color:#ccc;line-height:1.35">${d.description}</div>` : ""}`;
    })
    .on("mousemove", (e) => {
      const tt = document.getElementById("tooltip");
      tt.style.left = e.clientX + 12 + "px";
      tt.style.top = e.clientY - 10 + "px";
    })
    .on("mouseout", () => {
      document.getElementById("tooltip").style.display = "none";
      document.getElementById("tooltip").style.maxWidth = "250px";
    });

  allLinks.style("pointer-events", "stroke");

  // Nodes
  const nodes = nodeGroup.selectAll("g.node").data(visibleNodes, (d) => d.id);
  nodes.exit().remove();

  const nodesEnter = nodes.enter().append("g").attr("class", "node").style("cursor", "pointer");
  nodesEnter.append("circle");
  const allNodeGroups = nodesEnter.merge(nodes);

  allNodeGroups.select("circle")
    .attr("r", (d) => IC_RADIUS[d.ic_depth] || 10)
    .attr("fill", (d) => FRAME_COLORS[d.primary_frame] || "#666")
    .attr("fill-opacity", 0.85)
    .attr("stroke", (d) => FRAME_COLORS[d.primary_frame] || "#666")
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", (d) => TIER_DASH[d.legitimacy_tier] || null);

  // Labels
  const labels = labelGroup.selectAll("text").data(visibleNodes, (d) => d.id);
  labels.exit().remove();
  const labelsEnter = labels.enter().append("text")
    .attr("class", "node-label")
    .attr("dy", (d) => (IC_RADIUS[d.ic_depth] || 10) + 14);
  labelsEnter.merge(labels).text((d) => d.name);

  // Interactions
  allNodeGroups
    .on("mouseover", (e, d) => {
      hoveredNode = d.id;
      highlightNeighborhood(d.id, allLinks, allNodeGroups, labelsEnter.merge(labels));
      const tt = document.getElementById("tooltip");
      tt.style.display = "block";
      tt.innerHTML = `<div class="tt-name">${d.name}</div><div class="tt-tier">${d.legitimacy_tier.replace(/_/g, " ")} · IC: ${d.ic_depth.replace(/_/g, " ")}</div>`;
    })
    .on("mousemove", (e) => {
      const tt = document.getElementById("tooltip");
      tt.style.left = e.clientX + 12 + "px";
      tt.style.top = e.clientY - 10 + "px";
    })
    .on("mouseout", () => {
      hoveredNode = null;
      resetHighlight(allLinks, allNodeGroups, labelsEnter.merge(labels));
      document.getElementById("tooltip").style.display = "none";
    })
    .on("click", (e, d) => {
      if (onNodeClick) onNodeClick(d.id);
    });

  // Drag
  allNodeGroups.call(
    d3.drag()
      .on("start", (e, d) => {
        if (!e.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x; d.fy = d.y;
      })
      .on("drag", (e, d) => { d.fx = e.x; d.fy = e.y; })
      .on("end", (e, d) => {
        if (!e.active) simulation.alphaTarget(0);
        d.fx = null; d.fy = null;
      })
  );

  simulation.nodes(visibleNodes).on("tick", () => {
    allLinks
      .attr("x1", (d) => d.source.x)
      .attr("y1", (d) => d.source.y)
      .attr("x2", (d) => d.target.x)
      .attr("y2", (d) => d.target.y);
    allNodeGroups.attr("transform", (d) => `translate(${d.x},${d.y})`);
    labelsEnter.merge(labels).attr("x", (d) => d.x).attr("y", (d) => d.y + (IC_RADIUS[d.ic_depth] || 10) + 14);
  });

  simulation.force("link").links(visibleEdges);
  simulation.alpha(0.8).restart();
}

function filterNodes(nodes) {
  return nodes.filter((n) => {
    if (activeFilters.frames.size > 0 && !n.frames.some((f) => activeFilters.frames.has(f))) return false;
    if (activeFilters.depth !== "all" && n.ic_depth !== activeFilters.depth) return false;
    return true;
  });
}

function highlightNeighborhood(id, links, nodes, labels) {
  const neighbors = new Set([id]);
  links.each(function (d) {
    const sid = typeof d.source === "object" ? d.source.id : d.source;
    const tid = typeof d.target === "object" ? d.target.id : d.target;
    if (sid === id) neighbors.add(tid);
    if (tid === id) neighbors.add(sid);
  });

  nodes.style("opacity", (d) => neighbors.has(d.id) ? 1 : DIM_OPACITY);
  links.style("opacity", (d) => {
    const sid = typeof d.source === "object" ? d.source.id : d.source;
    const tid = typeof d.target === "object" ? d.target.id : d.target;
    return (sid === id || tid === id) ? 0.8 : DIM_OPACITY;
  });
  labels.style("opacity", (d) => neighbors.has(d.id) ? 1 : DIM_OPACITY);
}

function resetHighlight(links, nodes, labels) {
  nodes.style("opacity", 1);
  links.style("opacity", 0.5);
  labels.style("opacity", 1);
}

export function updateFilters(filters) {
  activeFilters = { ...activeFilters, ...filters };
  render();
}

export function focusNode(id) {
  const node = allNodes.find((n) => n.id === id);
  if (!node || !node.x) return;
  const rect = svg.node().getBoundingClientRect();
  const transform = d3.zoomTransform(svg.node());
  const targetX = rect.width / 2 - node.x * transform.k;
  const targetY = rect.height / 2 - node.y * transform.k;
  svg.transition().duration(500).call(
    d3.zoom().transform,
    d3.zoomIdentity.translate(targetX, targetY).scale(transform.k)
  );
}
