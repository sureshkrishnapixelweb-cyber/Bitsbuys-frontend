
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Accordion,
  Button,
  Collapse,
  Form,
  Nav,
  Navbar,
  Offcanvas,
  Image,
} from "react-bootstrap";

import "bootstrap/dist/css/bootstrap.min.css";
import "../../../public/assets/css/docs.css";

/* ───────────── Data ───────────── */

const ORIGINAL = "https://hyperliquid.gitbook.io/hyperliquid-docs";

const p = (title, slug, children = []) => ({
  title,
  slug,
  children,
});

const TABS = [
  {
    id: "docs",
    label: "Hyperliquid Docs",
    groups: [
      {
        title: "Hyperliquid Docs",
        items: [
          p("About Hyperliquid", "about-hyperliquid", [
            p("Hyperliquid 101 for non-crypto audiences", "about-hyperliquid/hyperliquid-101-for-non-crypto-audiences"),
            p("Core contributors", "about-hyperliquid/core-contributors"),
          ]),
          p("Onboarding", "onboarding", [
            p("How to start trading", "onboarding/how-to-start-trading"),
            p("How to use the HyperEVM", "onboarding/how-to-use-the-hyperevm"),
            p("How to stake HYPE", "onboarding/how-to-stake-hype"),
            p("Connect mobile via QR code", "onboarding/connect-mobile-via-qr-code"),
            p("Export your email wallet", "onboarding/export-your-email-wallet"),
            p("Testnet faucet", "onboarding/testnet-faucet"),
          ]),
          p("HyperCore", "hypercore", [
            p("Overview", "hypercore/overview"),
            p("USDC", "hypercore/usdc"),
            p("API servers", "hypercore/api-servers"),
            p("Clearinghouse", "hypercore/clearinghouse"),
            p("Oracle", "hypercore/oracle"),
            p("Order book", "hypercore/order-book"),
            p("Staking", "hypercore/staking"),
            p("Vaults", "hypercore/vaults"),
            p("Multi-sig", "hypercore/multi-sig"),
          ]),
          p("HyperEVM", "hyperevm", [
            p("Tools for HyperEVM builders", "hyperevm/tools-for-hyperevm-builders"),
          ]),
          p("Hyperliquid Improvement Proposals (HIPs)", "hyperliquid-improvement-proposals-hips", [
            p("HIP-1: Native token standard", "hyperliquid-improvement-proposals-hips/hip-1-native-token-standard"),
            p("HIP-2: Hyperliquidity", "hyperliquid-improvement-proposals-hips/hip-2-hyperliquidity"),
            p("HIP-3: Builder-deployed perpetuals", "hyperliquid-improvement-proposals-hips/hip-3-builder-deployed-perpetuals"),
            p("HIP-4: Outcome markets", "hyperliquid-improvement-proposals-hips/hip-4-outcome-markets"),
          ]),
          p("Trading", "trading", [
            p("Fees", "trading/fees"),
            p("Sub-accounts", "trading/sub-accounts"),
            p("Builder codes", "trading/builder-codes"),
            p("Margining", "trading/margining"),
            p("Liquidations", "trading/liquidations"),
            p("Funding", "trading/funding"),
            p("Order types", "trading/order-types"),
          ]),
          p("Validators", "validators", [
            p("Running a validator", "validators/running-a-validator"),
            p("Delegation program", "validators/delegation-program"),
          ]),
          p("Referrals", "referrals"),
          p("Points", "points"),
          p("Historical data", "historical-data"),
          p("Bug bounty program", "bug-bounty-program"),
          p("Audits", "audits"),
          p("Brand kit", "brand-kit"),
        ],
      },
      {
        title: "For developers",
        items: [
          p("API", "for-developers/api", [
            p("Notation", "for-developers/api/notation"),
            p("Asset IDs", "for-developers/api/asset-ids"),
            p("Info endpoint", "for-developers/api/info-endpoint"),
            p("Exchange endpoint", "for-developers/api/exchange-endpoint"),
            p("Websocket", "for-developers/api/websocket"),
            p("Error responses", "for-developers/api/error-responses"),
            p("Signing", "for-developers/api/signing"),
            p("Rate limits and user limits", "for-developers/api/rate-limits-and-user-limits"),
          ]),
          p("HyperEVM", "for-developers/hyperevm", [
            p("Dual-block architecture", "for-developers/hyperevm/dual-block-architecture"),
            p("JSON-RPC", "for-developers/hyperevm/json-rpc"),
          ]),
          p("Nodes", "for-developers/nodes"),
        ],
      },
    ],
  },
  {
    id: "builder",
    label: "Builder Tools",
    groups: [
      {
        title: "Builder Tools",
        items: [
          p("Read Me - Builder Tools", "builder-tools/read-me-builder-tools"),
          p("HyperEVM Tools", "builder-tools/hyperevm-tools"),
          p("HyperCore Tools", "builder-tools/hypercore-tools"),
        ],
      },
    ],
  },
  {
    id: "support",
    label: "Support",
    groups: [
      {
        title: "Support",
        items: [
          p("Read Me - Support Guide", "support/read-me-support-guide"),
          p("Connectivity issues", "support/faq/connectivity-issues"),
          p("Withdrawal issues", "support/faq/withdrawal-issues"),
          p("Trade outcome looks incorrect", "support/faq/trade-outcome-looks-incorrect"),
          p("HyperEVM issues", "support/faq/hyperevm-issues"),
          p("I got scammed/hacked", "support/faq/i-got-scammed-hacked"),
        ],
      },
    ],
  },
];

const HOME = "about-hyperliquid";

const HOME_HEADINGS = [
  { id: "what-is-hyperliquid", title: "What is Hyperliquid?" },
  { id: "technical-overview", title: "Technical overview" },
];

/* ───────────── Helper functions ───────────── */

const flatten = (items, section, out = []) => {
  items.forEach((item) => {
    out.push({
      title: item.title,
      slug: item.slug,
      section,
    });

    if (item.children?.length) {
      flatten(item.children, section, out);
    }
  });

  return out;
};

const tabPages = (tab) =>
  tab.groups.flatMap((group) => flatten(group.items, group.title));

const ALL_PAGES = TABS.flatMap(tabPages);

const contains = (item, slug) =>
  item.slug === slug ||
  (item.children || []).some((child) => contains(child, slug));

const tabOf = (slug) =>
  TABS.find((tab) =>
    tabPages(tab).some((page) => page.slug === slug)
  ) || TABS[0];

const getValidSlug = (hash) => {
  const requestedSlug = decodeURIComponent(
    (hash || "").replace(/^#/, "")
  );

  return ALL_PAGES.some((page) => page.slug === requestedSlug)
    ? requestedSlug
    : HOME;
};

/* ───────────── Search component ───────────── */

function Search({ onPick, enableShortcut = false }) {
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!enableShortcut) return;

    const onKey = (e) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        ref.current?.focus();
      }
    };

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [enableShortcut]);

  const results = useMemo(() => {
    const search = q.trim().toLowerCase();

    if (!search) return [];

    return ALL_PAGES.filter((item) =>
      item.title.toLowerCase().includes(search)
    ).slice(0, 8);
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
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />

      {!q && (
        <kbd className="hl-kbd d-none d-md-inline">
          Ctrl K
        </kbd>
      )}

      {focused && q && (
        <ul className="hl-results">
          {results.length > 0 ? (
            results.map((item) => (
              <li key={item.slug + item.section}>
                <a
                  href={`#${item.slug}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.preventDefault();
                    handlePick(item.slug);
                  }}
                >
                  {item.title}
                  <small>{item.section}</small>
                </a>
              </li>
            ))
          ) : (
            <li className="hl-empty">
              No pages match "{q}". Try a shorter term.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

/* ───────────── Navigation item ───────────── */

function NavItem({ item, current, go }) {
  const kids = item.children || [];
  const active = item.slug === current;

  const [open, setOpen] = useState(() =>
    contains(item, current)
  );

  useEffect(() => {
    if (contains(item, current)) {
      setOpen(true);
    }
  }, [current, item]);

  return (
    <li>
      <div className={`hl-link ${active ? "is-active" : ""}`}>
        <a
          href={`#${item.slug}`}
          className="hl-link-text"
          aria-current={active ? "page" : undefined}
          onClick={(e) => {
            e.preventDefault();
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
            onClick={() => setOpen((prev) => !prev)}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        )}
      </div>

      {kids.length > 0 && (
        <Collapse in={open}>
          <ul className="hl-sub">
            {kids.map((child) => (
              <NavItem
                key={child.slug}
                item={child}
                current={current}
                go={go}
              />
            ))}
          </ul>
        </Collapse>
      )}
    </li>
  );
}

/* ───────────── Sidebar ───────────── */

function Sidebar({ tab, current, go }) {
  return (
    <nav aria-label="Pages">
      {tab.groups.map((group) => (
        <section key={group.title} className="hl-group">
          <h2 className="hl-group-title">
            {group.title}
          </h2>

          <ul className="hl-nav">
            {group.items.map((item) => (
              <NavItem
                key={item.slug}
                item={item}
                current={current}
                go={go}
              />
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

/* ───────────── Table of contents ───────────── */

function Toc({ headings }) {
  const [active, setActive] = useState(headings[0]?.id);

  useEffect(() => {
    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter(Boolean);

    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top -
              b.boundingClientRect.top
          )[0];

        if (top) {
          setActive(top.target.id);
        }
      },
      {
        rootMargin: "-120px 0px -65% 0px",
      }
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, [headings]);

  const jump = (e, id) => {
    e.preventDefault();

    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
    });
  };

  return (
    <nav className="hl-toc" aria-label="On this page">
      <p className="hl-toc-title">On this page</p>

      <ul>
        {headings.map((heading) => (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              className={
                heading.id === active ? "is-active" : ""
              }
              onClick={(e) => jump(e, heading.id)}
            >
              {heading.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ───────────── Mobile TOC ───────────── */

function MobileToc({ headings }) {
  const jump = (e, id) => {
    e.preventDefault();

    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
    });
  };

  return (
    <Accordion className="hl-mtoc d-xl-none">
      <Accordion.Item eventKey="0">
        <Accordion.Header>
          On this page
        </Accordion.Header>

        <Accordion.Body>
          <ul>
            {headings.map((heading) => (
              <li key={heading.id}>
                <a
                  href={`#${heading.id}`}
                  onClick={(e) => jump(e, heading.id)}
                >
                  {heading.title}
                </a>
              </li>
            ))}
          </ul>
        </Accordion.Body>
      </Accordion.Item>
    </Accordion>
  );
}

/* ───────────── Home content ───────────── */

function HomeContent() {
  return (
    <>
      <h2 id="what-is-hyperliquid">
        What is Hyperliquid?
      </h2>

      <p>
        Hyperliquid is a performant blockchain built with the
        vision of a fully onchain open financial system.
        Liquidity, user applications, and trading activity
        synergize on a unified platform that will ultimately
        house all of finance.
      </p>

      <h2 id="technical-overview">
        Technical overview
      </h2>

      <p>
        Hyperliquid is a layer one blockchain (L1) written
        and optimized from first principles.
      </p>

      <p>
        Hyperliquid uses a custom consensus algorithm called
        HyperBFT inspired by HotStuff and its successors.
        Both the algorithm and networking stack are optimized
        from the ground up to support the unique demands of
        the L1.
      </p>

      <p>
        Hyperliquid state execution is split into two broad
        components: HyperCore and the HyperEVM. HyperCore
        includes fully onchain perpetual futures and spot
        order books. Every order, cancel, trade, and
        liquidation happens transparently with one-block
        finality inherited from HyperBFT. HyperCore currently
        supports 200k orders / second, with throughput
        constantly improving as the node software is further
        optimized.
      </p>

      <p>
        The HyperEVM brings the familiar general-purpose smart
        contract platform pioneered by Ethereum to the
        Hyperliquid blockchain. With the HyperEVM, the
        performant liquidity and financial primitives of
        HyperCore are available as permissionless building
        blocks for all users and builders. See the HyperEVM
        documentation section for more technical details.
      </p>

      <img
        src="https://2356094849-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2FyUdp569E6w18GdfqlGvJ%2Fuploads%2FPgVwhFtylBB2kaxhQtZz%2FStack.png?alt=media&token=fb5b86d0-95be-41bb-91d3-d08c8603c284"
        alt="Hyperliquid stack: HyperCore and HyperEVM on HyperBFT"
        width={563}
        style={{ maxWidth: "100%", height: "auto" }}
      />
    </>
  );
}

/* ───────────── Main page ───────────── */

export default function DocsPage() {
  const [slug, setSlug] = useState(HOME);
  const [menuOpen, setMenuOpen] = useState(false);

  // Bootstrap dark theme
  useEffect(() => {
    document.documentElement.setAttribute(
      "data-bs-theme",
      "dark"
    );
  }, []);

  // Read URL hash when the page loads and handle browser navigation
  useEffect(() => {
    const syncSlug = () => {
      setSlug(getValidSlug(window.location.hash));
    };

    syncSlug();

    window.addEventListener("popstate", syncSlug);
    window.addEventListener("hashchange", syncSlug);

    return () => {
      window.removeEventListener("popstate", syncSlug);
      window.removeEventListener("hashchange", syncSlug);
    };
  }, []);

  // Navigate to a documentation page
  const go = (newSlug) => {
    if (!ALL_PAGES.some((page) => page.slug === newSlug)) {
      return;
    }

    setSlug(newSlug);
    setMenuOpen(false);

    if (window.location.hash !== `#${newSlug}`) {
      window.history.pushState(
        { slug: newSlug },
        "",
        `#${newSlug}`
      );
    }

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Current tab and page
  const tab = tabOf(slug);
  const pages = tabPages(tab);

  const idx = pages.findIndex(
    (page) => page.slug === slug
  );

  const page = pages[idx] || pages[0];
  const prev = pages[idx - 1];
  const next = pages[idx + 1];

  const isHome = slug === HOME;

  return (
    <div className="hl-root">

      {/* ───────────── Header ───────────── */}

      <header className="hl-header">
        <Navbar as="div" className="hl-topbar">

          {/* Mobile menu button */}

          <Button
            variant="link"
            className="hl-menu d-lg-none"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </Button>

          {/* Logo */}

          <a
            href={`#${HOME}`}
            className="hl-brand"
            onClick={(e) => {
              e.preventDefault();
              go(HOME);
            }}
          >
            <Image
              src="/assets/images/logo.png"
              width={100}
              height={57}
              className="logo"
              alt="logo"
            />
          </a>

          <div className="hl-grow" />

          {/* Desktop search */}

          <div className="d-none d-lg-block">
            <Search
              onPick={go}
              enableShortcut={true}
            />
          </div>

        </Navbar>

        {/* Tabs */}

        <Nav
          as="nav"
          className="hl-tabs"
          aria-label="Sections"
        >
          {TABS.map((item) => (
            <Nav.Link
              key={item.id}
              href="#"
              className={`hl-tab ${item.id === tab.id ? "is-active" : ""
                }`}
              onClick={(e) => {
                e.preventDefault();
                go(tabPages(item)[0].slug);
              }}
            >
              {item.label}
            </Nav.Link>
          ))}
        </Nav>
      </header>

      {/* ───────────── Documentation layout ───────────── */}

      <div className="hl-shell">

        {/* Desktop sidebar */}

        <aside
          className="hl-sidebar d-none d-lg-block"
          aria-label="Documentation"
        >
          <Sidebar
            tab={tab}
            current={slug}
            go={go}
          />
        </aside>

        {/* Main content */}

        <main className="hl-main">
          <div className="hl-page">

            <article className="hl-article">

              <h1>{page.title}</h1>

              {isHome && (
                <MobileToc
                  headings={HOME_HEADINGS}
                />
              )}

              {isHome ? (
                <HomeContent />
              ) : (
                <>
                  <p>
                    This page has no content yet. Add the
                    copy for "{page.title}" here.
                  </p>

                  <p>
                    <a
                      className="alink"
                      href={`${ORIGINAL}/${slug}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View the original page
                    </a>
                  </p>
                </>
              )}

              {/* Previous / Next pagination */}

              <nav
                className="hl-pager"
                aria-label="Pagination"
              >
                {prev && (
                  <a
                    href={`#${prev.slug}`}
                    className="hl-pager-link"
                    onClick={(e) => {
                      e.preventDefault();
                      go(prev.slug);
                    }}
                  >
                    <small>Previous</small>
                    {prev.title}
                  </a>
                )}

                {next && (
                  <a
                    href={`#${next.slug}`}
                    className="hl-pager-link is-next"
                    onClick={(e) => {
                      e.preventDefault();
                      go(next.slug);
                    }}
                  >
                    <small>Next</small>
                    {next.title}
                  </a>
                )}
              </nav>

            </article>

            {/* Desktop table of contents */}

            {isHome && (
              <aside className="hl-toc-col d-none d-xl-block">
                <Toc headings={HOME_HEADINGS} />
              </aside>
            )}

          </div>
        </main>
      </div>

      {/* ───────────── Mobile Offcanvas ───────────── */}

      <Offcanvas
        show={menuOpen}
        onHide={() => setMenuOpen(false)}
        className="hl-offcanvas"
        placement="start"
      >
        <Offcanvas.Header
          closeButton
          closeVariant="white"
        >
          {/* Reuse Search component */}

          <Search onPick={go} />
        </Offcanvas.Header>

        <Offcanvas.Body>

          {/* Mobile sidebar */}

          <Sidebar
            tab={tab}
            current={slug}
            go={go}
          />

        </Offcanvas.Body>
      </Offcanvas>

    </div>
  );
}
