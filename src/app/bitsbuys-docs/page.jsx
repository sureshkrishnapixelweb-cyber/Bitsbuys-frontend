"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
	Accordion,
	Badge,
	Button,
	Card,
	Collapse,
	Form,
	Image,
	Nav,
	Navbar,
	Offcanvas,
	Table,
} from "react-bootstrap";

import "bootstrap/dist/css/bootstrap.min.css";
import "../../../public/assets/css/docs.css";
import { CONTENT, ENDPOINTS, TAB_DATA } from "./docs-data";

const p = (title, slug, children = []) => ({ title, slug, children });
const asPage = (item) => p(item.title, item.slug, (item.children || []).map(asPage));
const TABS = TAB_DATA.map((tab) => ({
	...tab,
	groups: tab.groups.map((group) => ({ ...group, items: group.items.map(asPage) })),
}));
const HOME = "about-bitsbuys";
const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost/bitsbuy/api/public/api";
const subscribeToFrontendOrigin = () => () => { };
const getFrontendOrigin = () => process.env.NEXT_PUBLIC_FRONTEND_URL || window.location.origin;
const getServerFrontendOrigin = () => process.env.NEXT_PUBLIC_FRONTEND_URL || "";
const LANGUAGES = ["curl", "javascript"];
const METHOD_COLORS = {
	GET: "#198754",
	POST: "#0d6efd",
	PUT: "#fd7e14",
	DELETE: "#dc3545",
	WS: "#6f42c1",
};

const flatten = (items, section, out = []) => {
	items.forEach((item) => {
		out.push({ title: item.title, slug: item.slug, section });
		if (item.children?.length) flatten(item.children, section, out);
	});
	return out;
};

const tabPages = (tab) => tab.groups.flatMap((group) => flatten(group.items, group.title));
const ALL_PAGES = TABS.flatMap(tabPages);
const contains = (item, slug) => item.slug === slug || (item.children || []).some((child) => contains(child, slug));
const tabOf = (slug) => TABS.find((tab) => tabPages(tab).some((page) => page.slug === slug)) || TABS[0];

const getValidSlug = (hash) => {
	try {
		const requestedSlug = decodeURIComponent((hash || "").replace(/^#/, ""));
		return ALL_PAGES.some((page) => page.slug === requestedSlug) ? requestedSlug : HOME;
	} catch {
		return HOME;
	}
};

const queryString = (query = {}) =>
	Object.entries(query)
		.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
		.join("&");

const sectionHeadings = (slug, sections) =>
	sections.flatMap((section) => {
		const id = `${slug}-${section.id}`;
		if (section.type === "endpoint") {
			return [
				{ id, title: section.title, level: 2 },
				{ id: `${id}-parameters`, title: "Parameters", level: 3 },
				{ id: `${id}-request`, title: "Example request", level: 3 },
				{ id: `${id}-response`, title: "Example response", level: 3 },
				{ id: `${id}-errors`, title: "Errors", level: 3 },
				...(section.endpoint.notes?.length ? [{ id: `${id}-notes`, title: "Notes", level: 3 }] : []),
			];
		}
		return [{ id, title: section.title, level: section.type === "h3" ? 3 : 2 }];
	});

const buildHttpExamples = (endpoint, url) => {
	const fullUrl = url;
	const hasBody = endpoint.body !== undefined;
	const bodyText = hasBody ? JSON.stringify(endpoint.body, null, 2) : "";
	const curlLines = [
		`curl -X ${endpoint.method} '${fullUrl}'`,
		'  -H "Accept: application/json"',
	];
	if (endpoint.auth === "Sanctum session") {
		curlLines.push('  -H "Cookie: $SESSION_COOKIE"', '  -H "X-XSRF-TOKEN: $XSRF_TOKEN"');
	}
	if (hasBody) {
		curlLines.push('  -H "Content-Type: application/json"', `  --data '${JSON.stringify(endpoint.body)}'`);
	}

	const headers = endpoint.auth === "Sanctum session"
		? `const xsrfToken = decodeURIComponent(document.cookie.split("; ").find((cookie) => cookie.startsWith("XSRF-TOKEN="))?.split("=")[1] ?? "");\nconst headers = { "Accept": "application/json", "Content-Type": "application/json", "X-XSRF-TOKEN": xsrfToken };`
		: `const headers = { "Accept": "application/json", "Content-Type": "application/json" };`;
	const javascript = `${headers}\n\nconst response = await fetch("${fullUrl}", {\n  method: "${endpoint.method}",\n  ${endpoint.auth === "Sanctum session" ? 'credentials: "include",\n  ' : ""}headers,${hasBody ? `\n  body: JSON.stringify(${bodyText.replace(/\n/g, "\n  ")}),` : ""}\n});\n${endpoint.csv ? "const csv = await response.text();\nconsole.log(csv);" : "const data = await response.json();\nconsole.log(data);"}`;
	return { curl: curlLines.join(" \\\n"), javascript };
};

function Search({ onPick, enableShortcut = false }) {
	const [q, setQ] = useState("");
	const [focused, setFocused] = useState(false);
	const ref = useRef(null);

	useEffect(() => {
		if (!enableShortcut) return undefined;
		const onKey = (event) => {
			if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
				event.preventDefault();
				ref.current?.focus();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [enableShortcut]);

	const results = useMemo(() => {
		const search = q.trim().toLowerCase();
		return search ? ALL_PAGES.filter((item) => item.title.toLowerCase().includes(search)).slice(0, 8) : [];
	}, [q]);

	const handlePick = (slug) => {
		onPick(slug);
		setQ("");
		setFocused(false);
	};

	return (
		<div className="hl-search">
			<Form.Control
				ref={ref}
				type="search"
				placeholder="Search docs"
				aria-label="Search docs"
				value={q}
				onChange={(event) => setQ(event.target.value)}
				onFocus={() => setFocused(true)}
				onBlur={() => setFocused(false)}
			/>
			{!q && <kbd className="hl-kbd d-none d-md-inline">Ctrl K</kbd>}
			{focused && q && (
				<ul className="hl-results">
					{results.length ? results.map((item) => (
						<li key={`${item.slug}-${item.section}`}>
							<a
								href={`#${item.slug}`}
								onMouseDown={(event) => event.preventDefault()}
								onClick={(event) => {
									event.preventDefault();
									handlePick(item.slug);
								}}
							>
								{item.title}
								<small>{item.section}</small>
							</a>
						</li>
					)) : <li className="hl-empty">No pages match &quot;{q}&quot;. Try a shorter term.</li>}
				</ul>
			)}
		</div>
	);
}

function NavItem({ item, current, go }) {
	const kids = item.children || [];
	const active = item.slug === current;
	const [openOverride, setOpenOverride] = useState(null);
	const open = openOverride ?? contains(item, current);

	return (
		<li>
			<div className={`hl-link ${active ? "is-active" : ""}`}>
				<a
					href={`#${item.slug}`}
					className="hl-link-text"
					aria-current={active ? "page" : undefined}
					onClick={(event) => {
						event.preventDefault();
						go(item.slug);
					}}
				>
					{item.title}
				</a>
				{kids.length > 0 && (
					<button
						type="button"
						className="hl-caret"
						aria-expanded={open}
						aria-label={`Toggle ${item.title}`}
						onClick={() => setOpenOverride(!open)}
					>
						<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
							<path d="M9 6l6 6-6 6" />
						</svg>
					</button>
				)}
			</div>
			{kids.length > 0 && (
				<Collapse in={open}>
					<ul className="hl-sub">
						{kids.map((child) => <NavItem key={child.slug} item={child} current={current} go={go} />)}
					</ul>
				</Collapse>
			)}
		</li>
	);
}

function Sidebar({ tab, current, go }) {
	return (
		<nav aria-label="Pages">
			{tab.groups.map((group) => (
				<section key={group.title} className="hl-group">
					<h2 className="hl-group-title">{group.title}</h2>
					<ul className="hl-nav">
						{group.items.map((item) => <NavItem key={item.slug} item={item} current={current} go={go} />)}
					</ul>
				</section>
			))}
		</nav>
	);
}

function Toc({ headings }) {
	const [active, setActive] = useState(headings[0]?.id);

	useEffect(() => {
		const elements = headings.map((heading) => document.getElementById(heading.id)).filter(Boolean);
		if (!elements.length) return undefined;
		const observer = new IntersectionObserver(
			(entries) => {
				const top = entries
					.filter((entry) => entry.isIntersecting)
					.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
				if (top) setActive(top.target.id);
			},
			{ rootMargin: "-120px 0px -65% 0px" },
		);
		elements.forEach((element) => observer.observe(element));
		return () => observer.disconnect();
	}, [headings]);

	const jump = (event, id) => {
		event.preventDefault();
		document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
	};

	return (
		<nav className="hl-toc" aria-label="On this page">
			<p className="hl-toc-title">On this page</p>
			<ul>
				{headings.map((heading) => (
					<li key={heading.id} className={heading.level === 3 ? "ms-3" : undefined}>
						<a href={`#${heading.id}`} className={heading.id === active ? "is-active" : ""} onClick={(event) => jump(event, heading.id)}>
							{heading.title}
						</a>
					</li>
				))}
			</ul>
		</nav>
	);
}

function MobileToc({ headings }) {
	const jump = (event, id) => {
		event.preventDefault();
		document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
	};

	return (
		<Accordion className="hl-mtoc d-xl-none">
			<Accordion.Item eventKey="0">
				<Accordion.Header>On this page</Accordion.Header>
				<Accordion.Body>
					<ul>
						{headings.map((heading) => (
							<li key={heading.id} className={heading.level === 3 ? "ms-3" : undefined}>
								<a href={`#${heading.id}`} onClick={(event) => jump(event, heading.id)}>{heading.title}</a>
							</li>
						))}
					</ul>
				</Accordion.Body>
			</Accordion.Item>
		</Accordion>
	);
}

function CopyButton({ value, label = "Copy" }) {
	const [status, setStatus] = useState("");
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(value);
			setStatus("Copied");
		} catch (error) {
			setStatus(`Copy failed${error instanceof Error ? `: ${error.message}` : "."}`);
		}
	};

	return (
		<span className="d-inline-flex align-items-center gap-2">
			<Button size="sm" variant="outline-secondary" onClick={copy} aria-label={label}>{label}</Button>
			{status && <small className="text-muted" role="status">{status}</small>}
		</span>
	);
}

function CodeBlock({ value, label = "Copy code" }) {
	return (
		<Card className="mb-3" style={{ backgroundColor: "var(--hl-panel)", borderColor: "var(--hl-line)" }}>
			<Card.Body className="p-2">
				<div className="d-flex justify-content-end mb-2">
					<CopyButton value={value} label={label} />
				</div>
				<pre className="mb-0 overflow-auto small p-3" style={{ backgroundColor: "var(--hl-bg)", color: "var(--hl-text)", border: "1px solid var(--hl-line)", borderRadius: "0.375rem" }}>
					<code>{value}</code>
				</pre>
			</Card.Body>
		</Card>
	);
}

function ParameterTable({ rows }) {
	return (
		<div className="table-responsive mb-3">
			<Table variant="dark" hover className="mb-0 align-middle">
				<thead><tr><th>Name</th><th>Type</th><th>Required</th><th>Description</th></tr></thead>
				<tbody>
					{rows.map((row) => (
						<tr key={row.name}>
							<td><code>{row.name}</code></td>
							<td>{row.type}</td>
							<td>{row.required}</td>
							<td>{row.description}</td>
						</tr>
					))}
				</tbody>
			</Table>
		</div>
	);
}

function Endpoint({ endpoint, id, frontendOrigin }) {
	const [language, setLanguage] = useState("curl");
	const route = `${endpoint.path}${endpoint.query ? `?${queryString(endpoint.query)}` : ""}`;
	const url = endpoint.method === "WS"
		? endpoint.path
		: endpoint.frontend
			? `${frontendOrigin.replace(/\/$/, "")}${route}`
			: `${API_BASE_URL.replace(/\/$/, "")}${route}`;
	const samples = endpoint.samples || buildHttpExamples(endpoint, url);
	const isWebSocket = endpoint.method === "WS";
	const responseText = endpoint.csv
		? `Content-Type: ${endpoint.csv.contentType}\nContent-Disposition: ${endpoint.csv.contentDisposition}\n\n${endpoint.csv.sample}`
		: JSON.stringify(endpoint.response, null, 2);

	return (
		<section className="mb-4">
			<h2 id={id}>{endpoint.title || ""}</h2>
			<p>{endpoint.description}</p>
			<div className="d-flex flex-wrap align-items-center gap-2 mb-3">
				<Badge style={{ backgroundColor: METHOD_COLORS[endpoint.method] }}>{endpoint.method}</Badge>
				<code className="overflow-auto">{url}</code>
				{!isWebSocket && <CopyButton value={url} label="Copy URL" />}
			</div>
			<p><strong>Authentication:</strong> {endpoint.auth || "Public"}</p>

			<h3 id={`${id}-parameters`}>Parameters</h3>
			{endpoint.parameters?.length ? <ParameterTable rows={endpoint.parameters} /> : <p>No request parameters.</p>}

			<h3 id={`${id}-request`}>Example request</h3>
			{!isWebSocket && (
				<Nav variant="pills" className="d-flex flex-wrap gap-2 mb-2" aria-label="Example language">
					{LANGUAGES.map((item) => (
						<Nav.Item key={item}>
							<Button size="sm" variant={language === item ? "secondary" : "outline-secondary"} onClick={() => setLanguage(item)}>
								{item === "javascript" ? "JavaScript (fetch)" : "curl"}
							</Button>
						</Nav.Item>
					))}
				</Nav>
			)}
			<CodeBlock value={isWebSocket ? samples.javascript : samples[language]} label="Copy request" />

			<h3 id={`${id}-response`}>Example response</h3>
			<CodeBlock value={responseText} label="Copy response" />

			<h3 id={`${id}-errors`}>Errors</h3>
			<div className="table-responsive mb-3">
				<Table variant="dark" hover className="mb-0 align-middle">
					<thead><tr><th>Status</th><th>Meaning</th></tr></thead>
					<tbody>{(endpoint.errors || []).map((error, index) => <tr key={`${error.status}-${index}`}><td>{error.status}</td><td>{error.description}</td></tr>)}</tbody>
				</Table>
			</div>
			{endpoint.notes?.length > 0 && (
				<>
					<h3 id={`${id}-notes`}>Notes</h3>
					<ul>{endpoint.notes.map((note) => <li key={note}>{note}</li>)}</ul>
				</>
			)}
		</section>
	);
}

function Formula({ section, id }) {
	return (
		<section className="mb-4">
			<h2 id={id}>{section.title}</h2>
			<CodeBlock value={section.formula} label="Copy formula" />
			{section.variables?.length > 0 && (
				<div className="table-responsive mb-3">
					<Table variant="dark" hover className="mb-0 align-middle">
						<thead><tr><th>Variable</th><th>Definition</th></tr></thead>
						<tbody>{section.variables.map((item) => <tr key={item.name}><td><code>{item.name}</code></td><td>{item.definition}</td></tr>)}</tbody>
					</Table>
				</div>
			)}
			<Card className="mb-3" style={{ backgroundColor: "var(--hl-panel)", borderColor: "var(--hl-line)" }}>
				<Card.Body><strong>Worked example</strong><p className="mb-0 mt-2">{section.example}</p></Card.Body>
			</Card>
			<p className="small text-muted">{section.precision}</p>
		</section>
	);
}

function PageContent({ slug, content, frontendOrigin }) {
	return content.sections.map((section) => {
		const id = `${slug}-${section.id}`;
		if (section.type === "endpoint") {
			return <Endpoint key={section.id} id={id} endpoint={{ ...section.endpoint, title: section.title }} frontendOrigin={frontendOrigin} />;
		}
		if (section.type === "formula") return <Formula key={section.id} id={id} section={section} />;
		if (section.type === "h3") {
			return <section key={section.id} className="mb-4"><h3 id={id}>{section.title}</h3>{section.paragraphs?.map((paragraph, index) => <p key={`${section.id}-${index}`}>{paragraph}</p>)}</section>;
		}
		if (section.type === "list") {
			const renderItems = (items) => (
				<ul>{items.map((item, index) => (
					<li key={`${item.term}-${index}`}>
						<strong>{item.term}</strong> — {item.definition}
						{item.children?.length ? renderItems(item.children) : null}
					</li>
				))}</ul>
			);
			return <section key={section.id} className="mb-4"><h2 id={id}>{section.title}</h2>{renderItems(section.items)}</section>;
		}
		if (section.type === "table") {
			return (
				<section key={section.id} className="mb-4">
					<h2 id={id}>{section.title}</h2>
					<div className="table-responsive mb-3">
						<Table variant="dark" hover className="mb-0 align-middle">
							<thead><tr>{section.headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
							<tbody>{section.rows.map((row, rowIndex) => <tr key={`${section.id}-${rowIndex}`}>{row.map((cell, cellIndex) => <td key={`${rowIndex}-${cellIndex}`}>{cell}</td>)}</tr>)}</tbody>
						</Table>
					</div>
				</section>
			);
		}
		if (section.type === "callout") {
			return (
				<section key={section.id} className="mb-4">
					<h2 id={id}>{section.title}</h2>
					<Card className="mb-3" style={{ backgroundColor: "var(--hl-panel)", borderColor: "var(--hl-line)" }}>
						<Card.Body>{section.body}</Card.Body>
					</Card>
				</section>
			);
		}
		return (
			<section key={section.id} className="mb-4">
				<h2 id={id}>{section.title}</h2>
				{section.paragraphs?.map((paragraph, index) => <p key={`${section.id}-${index}`}>{paragraph}</p>)}
			</section>
		);
	});
}

export default function DocsPage() {
	const [slug, setSlug] = useState(HOME);
	const [menuOpen, setMenuOpen] = useState(false);
	const frontendOrigin = useSyncExternalStore(
		subscribeToFrontendOrigin,
		getFrontendOrigin,
		getServerFrontendOrigin,
	);

	useEffect(() => {
		document.documentElement.setAttribute("data-bs-theme", "dark");
	}, []);

	useEffect(() => {
		const syncSlug = () => setSlug(getValidSlug(window.location.hash));
		syncSlug();
		window.addEventListener("popstate", syncSlug);
		window.addEventListener("hashchange", syncSlug);
		return () => {
			window.removeEventListener("popstate", syncSlug);
			window.removeEventListener("hashchange", syncSlug);
		};
	}, []);

	const go = (newSlug) => {
		if (!ALL_PAGES.some((page) => page.slug === newSlug)) return;
		setSlug(newSlug);
		setMenuOpen(false);
		if (window.location.hash !== `#${newSlug}`) window.history.pushState({ slug: newSlug }, "", `#${newSlug}`);
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	const tab = tabOf(slug);
	const pages = tabPages(tab);
	const idx = pages.findIndex((page) => page.slug === slug);
	const page = pages[idx] || pages[0];
	const prev = pages[idx - 1];
	const next = pages[idx + 1];
	const content = CONTENT[slug];
	const headings = useMemo(() => sectionHeadings(slug, content.sections), [slug, content]);

	return (
		<div className="hl-root">
			<header className="hl-header">
				<Navbar as="div" className="hl-topbar">
					<Button variant="link" className="hl-menu d-lg-none" onClick={() => setMenuOpen(true)} aria-label="Open navigation">
						<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
							<path d="M4 7h16M4 12h16M4 17h16" />
						</svg>
					</Button>
					<a href={`#${HOME}`} className="hl-brand" onClick={(event) => { event.preventDefault(); go(HOME); }}>
						<Image src="/assets/images/logo.png" width={100} height={57} className="logo" alt="BitsBuys" />
					</a>
					<div className="hl-grow" />
					<div className="d-none d-lg-block"><Search onPick={go} enableShortcut /></div>
				</Navbar>
				<Nav as="nav" className="hl-tabs" aria-label="Sections">
					{TABS.map((item) => (
						<Nav.Link
							key={item.id}
							href="#"
							className={`hl-tab ${item.id === tab.id ? "is-active" : ""}`}
							onClick={(event) => { event.preventDefault(); go(tabPages(item)[0].slug); }}
						>
							{item.label}
						</Nav.Link>
					))}
				</Nav>
			</header>

			<div className="hl-shell">
				<aside className="hl-sidebar d-none d-lg-block" aria-label="Documentation">
					<Sidebar tab={tab} current={slug} go={go} />
				</aside>
				<main className="hl-main">
					<div className="hl-page">
						<article className="hl-article">
							<h1>{page.title}</h1>
							<MobileToc key={`mobile-${slug}`} headings={headings} />
							<PageContent slug={slug} content={content} frontendOrigin={frontendOrigin} />
							<nav className="hl-pager" aria-label="Pagination">
								{prev && <a href={`#${prev.slug}`} className="hl-pager-link" onClick={(event) => { event.preventDefault(); go(prev.slug); }}><small>Previous</small>{prev.title}</a>}
								{next && <a href={`#${next.slug}`} className="hl-pager-link is-next" onClick={(event) => { event.preventDefault(); go(next.slug); }}><small>Next</small>{next.title}</a>}
							</nav>
						</article>
						<aside className="hl-toc-col d-none d-xl-block"><Toc key={slug} headings={headings} /></aside>
					</div>
				</main>
			</div>

			<Offcanvas show={menuOpen} onHide={() => setMenuOpen(false)} className="hl-offcanvas" placement="start">
				<Offcanvas.Header closeButton closeVariant="white"><Search onPick={go} /></Offcanvas.Header>
				<Offcanvas.Body><Sidebar tab={tab} current={slug} go={go} /></Offcanvas.Body>
			</Offcanvas>
		</div>
	);
}
