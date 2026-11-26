const ok = (data, message = "OK") => ({ success: true, data, message });
const failed = [
	{ status: "Application error", description: "The response uses success=false with a message and may include validation or business-rule details in data." },
	{ status: "401", description: "The request requires an authenticated BitsBuys session." },
	{ status: "429", description: "The API request limit has been reached; retry after the rate-limit window." },
];
const param = (name, type, required, description) => ({ name, type, required, description });
const ep = (method, path, title, description, auth, parameters, body, response, options = {}) => ({
	method,
	path,
	title,
	description,
	auth,
	parameters,
	...(body === undefined ? {} : { body }),
	response,
	errors: options.errors || (auth === "Sanctum session"
		? failed
		: [failed[0], failed[2]]),
	notes: options.notes || ["Use current account and market data when preparing the request."],
	...(options.query ? { query: options.query } : {}),
	...(options.frontend ? { frontend: true } : {}),
	...(options.csv ? { csv: options.csv } : {}),
	...(options.samples ? { samples: options.samples } : {}),
});

export const ENDPOINTS = {
	nonce: ep("POST", "/api/auth/nonce", "Request a sign-in nonce",
		"Issues a short-lived nonce for the wallet address before the wallet signs a BitsBuys sign-in message.",
		"Public", [param("address", "string", "Yes", "EVM or Solana wallet address.")],
		{ address: "0x6f03D628ff5520936341fb5Dd4283DaBAC031642" },
		{ nonce: "a1b2c3d4" },
		{ frontend: true, errors: [{ status: "400", description: "The request body is not valid JSON." }] }),
	verify: ep("POST", "/api/auth/verify", "Verify a wallet signature",
		"Checks the submitted signature against the outstanding wallet nonce. A successful verification consumes the nonce.",
		"Public", [
		param("address", "string", "Yes", "Wallet address associated with the nonce."),
		param("message", "string", "Yes", "The sign-in message signed by the wallet; it must contain the current nonce."),
		param("signature", "string", "Yes", "Wallet signature."),
		param("walletType", "enum: evm, solana", "Yes", "Wallet signature format to verify."),
	],
		{
			address: "0x6f03D628ff5520936341fb5Dd4283DaBAC031642",
			message: "Sign in to BitsBuys. Nonce: a1b2c3d4",
			signature: "0xa0e4a240914f50c613b1189d7352a84e4e87f3f9386f5e2f671d6783fb8f67740c233a7390bc3ea17d27dd48e2300e5d06acab4e3a5b9a891fe74afade07c0c61b",
			walletType: "evm",
		},
		{ user: { address: "0x6f03D628ff5520936341fb5Dd4283DaBAC031642", walletType: "evm" } },
		{
			frontend: true, errors: [
				{ status: "400", description: "A required field is missing, the nonce expired, the message does not contain the nonce, or walletType is unsupported." },
				{ status: "401", description: "The signature could not be verified or is invalid." },
			], notes: ["The nonce expires after five minutes and is single-use after successful verification."]
		}),
	markets: ep("POST", "/perpetuals/markets", "List perpetual markets",
		"Returns active perpetual market symbols, contract precision, displayed price, and market status.",
		"Public", [], undefined,
		ok({ derivativepairs: [{ pairname: "BTCUSDC", pairslug: "BTCUSDC", urlslug: "BTC_USDC", coinone: "BTC", cointwo: "USDC", coinone_liqdtyname: "BTC", cointwo_liqdtyname: "USDC", coinone_decimal: 6, cointwo_decimal: 2, contract: "BTCUSDC", keytype: "perpetual", contracttype: "LinearPerpetual", pairtype: "perpetual", liveprice: "60000.00", hrexchange: "0.00", image_url: "/images/coins/btc.svg", coinname: "Bitcoin", status: 1 }] }),
		{ errors: failed }),
	orderbookPublic: ep("GET", "/perpetuals/orderbook", "Get a public order book",
		"Returns aggregated bid and ask levels for one perpetual market.",
		"Public", [param("pair_id", "integer", "Yes", "Active perpetual market identifier.")], undefined,
		{ status: true, data: { bids: [{ price: "59995.00", volume: "0.420000", total: "25197.90" }], asks: [{ price: "60005.00", volume: "0.310000", total: "18601.55" }] }, message: "Order book" },
		{ query: { pair_id: 12 }, errors: [{ status: "422", description: "pair_id is missing or fails the endpoint validation." }] }),
	orderbookLegacy: ep("POST", "/perpetuals/orderbook", "Get trading-client order-book data",
		"Returns the book, market decimal settings, and recent executions consumed by the trading interface.",
		"Public", [param("pair", "market identifier", "Yes", "Perpetual market identifier.")], { pair: 12 },
		ok({ coinone_decimal: 6, cointwo_decimal: 2, sell_order_book: [["60005.00", "0.310000", "18601.55"]], buy_order_book: [["59995.00", "0.420000", "25197.90"]], tradehistory: [{ trade_type: "Buy", order_type: "Market", price: "60000.00", volume: "0.020000", time: "2026-11-05 12:00:00" }] }),
		{ errors: [{ status: "200", description: "Invalid market and validation failures use the endpoint's failure response envelope." }], notes: ["This POST operation shares its path with the GET public order book and uses the pair field."] }),
	tickers: ep("GET", "/perpetuals/tickers", "Get market tickers",
		"Returns active ticker data, including the latest trade, mark and oracle prices, 24-hour statistics, and open interest.",
		"Public", [], undefined,
		{ status: true, data: [{ id: 12, pair: 12, symbol: "BTCUSDC", pairname: "BTCUSDC", coinone: "BTC", cointwo: "USDC", coinone_decimal: 6, cointwo_decimal: 2, liveprice: 60000, change_24h: 1.25, high_24h: 60500, low_24h: 59000, volume_24h: 125.5, image_url: "/images/coins/btc.svg" }], message: "Tickers fetched successfully" }),
	recentTrades: ep("GET", "/perpetuals/recent-trades", "Get recent trades",
		"Returns recent executions for a selected market.",
		"Public", [
		param("pair_id", "integer", "Yes", "Active perpetual market identifier."),
		param("limit", "integer", "No", "Maximum records; 1–100, default 30."),
	], undefined,
		{ status: true, data: [{ price: 60005, volume: 0.02, trade_type: 1, created_at: "2026-11-05T12:00:00Z" }, { price: 60000, volume: 0.015, trade_type: 2, created_at: "2026-11-05T11:59:58Z" }], message: "Recent trades fetched successfully" },
		{ query: { pair_id: 12, limit: 2 }, errors: [{ status: "422", description: "pair_id or limit is invalid." }] }),
	candles: ep("GET", "/perpetuals/candles", "Get market candles",
		"Returns OHLCV candles for a market and interval.",
		"Public", [
		param("pair_id", "integer", "Yes", "Active perpetual market identifier."),
		param("interval", "string", "No", "Supported intervals are 1m, 5m, 15m, 1h, 4h, and 1d; defaults to 1m."),
		param("limit", "integer", "No", "Maximum candles; 1–500, default 200."),
	], undefined,
		{ status: true, data: [{ time: 1793880000, open: 59990, high: 60010, low: 59980, close: 60005, volume: 1.24 }], message: "Candles fetched successfully" },
		{ query: { pair_id: 12, interval: "1m", limit: 1 }, errors: [{ status: "422", description: "pair_id, interval, or limit is invalid." }] }),
	marketOrder: ep("POST", "/perpetuals/market-trade", "Place a market order",
		"Submits an immediate order that matches available opposing liquidity. Any unfilled remainder is cancelled.",
		"Sanctum session", [
		param("pair", "market identifier", "Yes", "Active market identifier."),
		param("amount", "number > 0", "Yes", "Base-asset quantity."),
		param("type", "enum: Buy, Sell", "Yes", "Order side; upper- and lowercase values are accepted."),
		param("leverage", "integer ≥ 1", "Yes", "Requested leverage, clamped to the market's configured tier."),
		param("margin_mode", "enum: isolated, cross", "Yes", "Margin mode."),
		param("take_profit", "number ≥ 0", "No", "Optional take-profit trigger price."),
		param("stop_loss", "number ≥ 0", "No", "Optional stop-loss trigger price."),
		param("tp_trigger_by", "enum: LastPrice, MarkPrice", "No", "Take-profit reference; defaults to LastPrice."),
		param("sl_trigger_by", "enum: LastPrice, MarkPrice", "No", "Stop-loss reference; defaults to LastPrice."),
		param("reduce_only", "boolean", "No", "Only reduce an opposite-side open position; the quantity is capped to that position."),
	], { pair: 12, amount: 0.1, type: "Buy", leverage: 5, margin_mode: "isolated", reduce_only: false, tp_trigger_by: "MarkPrice" },
		ok({ balance: "49200.00000000", site_balance: "0.00000000", order_status: "filled", filled_volume: "0.100000", remaining_volume: "0.000000", avg_fill_price: "60000.00", applied_leverage: 5 }, "Market order processed"),
		{ errors: [{ status: "401", description: "The user is not authenticated." }, { status: "422", description: "The order parameters fail validation or a market/trading guard rejects the request." }, ...failed.slice(1)] }),
	limitOrder: ep("POST", "/perpetuals/limit-trade", "Place a limit order",
		"Submits a priced order. It matches eligible resting liquidity and rests any unfilled quantity on the order book.",
		"Sanctum session", [
		param("pair", "market identifier", "Yes", "Active market identifier."),
		param("price", "number > 0", "Yes", "Limit price."),
		param("amount", "number > 0", "Yes", "Base-asset quantity."),
		param("type", "enum: Buy, Sell", "Yes", "Order side."),
		param("leverage", "integer ≥ 1", "Yes", "Requested leverage, clamped to the market's configured tier."),
		param("margin_mode", "enum: isolated, cross", "Yes", "Margin mode."),
		param("take_profit", "number ≥ 0", "No", "Optional take-profit trigger price."),
		param("stop_loss", "number ≥ 0", "No", "Optional stop-loss trigger price."),
		param("tp_trigger_by", "enum: LastPrice, MarkPrice", "No", "Take-profit reference; defaults to LastPrice."),
		param("sl_trigger_by", "enum: LastPrice, MarkPrice", "No", "Stop-loss reference; defaults to LastPrice."),
		param("reduce_only", "boolean", "No", "Only reduce an opposite-side open position."),
	], { pair: 12, price: 59950, amount: 0.1, type: "Buy", leverage: 5, margin_mode: "isolated", reduce_only: false },
		ok({ order_id: "ord_8314", order_status: "resting", filled_volume: "0.000000", remaining_volume: "0.100000", avg_fill_price: null, applied_leverage: 5 }, "Limit order processed"),
		{ errors: [{ status: "401", description: "The user is not authenticated." }, { status: "422", description: "Validation, price-band, reduce-only, or trading eligibility checks rejected the order." }, ...failed.slice(1)] }),
	stopOrder: ep("POST", "/perpetuals/trade/stop", "Place a stop-market or stop-limit order",
		"Creates a stop that remains untriggered until mark price crosses stop_price. A stop-limit order also supplies its execution limit price.",
		"Sanctum session", [
		param("pair", "market identifier", "Yes", "Active market identifier."),
		param("order_kind", "enum: stop_market, stop_limit", "Yes", "Stop order execution type."),
		param("type", "enum: Buy, Sell", "Yes", "Buy stops must be above mark; sell stops must be below mark when submitted."),
		param("stop_price", "number > 0", "Yes", "Trigger price."),
		param("price", "number > 0", "For stop_limit", "Limit execution price; required only for stop_limit."),
		param("amount", "number > 0", "Yes", "Base-asset quantity."),
		param("leverage", "integer ≥ 1", "Yes", "Requested leverage, clamped by market tiers."),
		param("margin_mode", "enum: isolated, cross", "Yes", "Margin mode."),
		param("reduce_only", "boolean", "No", "Only reduce an opposite-side open position."),
	], { pair: 12, order_kind: "stop_limit", type: "Buy", stop_price: 61000, price: 61050, amount: 0.1, leverage: 5, margin_mode: "isolated", reduce_only: false },
		ok({ order_id: 8315, order_status: "untriggered", applied_leverage: 5, balance: "49200.00000000", site_balance: "0.00000000" }, "Stop order placed"),
		{ errors: [{ status: "401", description: "The user is not authenticated." }, { status: "422", description: "Validation, stop-price, price-band, or stop-count guard rejected the order." }, ...failed.slice(1)], notes: ["The server caps untriggered stops per user and market."] }),
	cancelOrder: ep("POST", "/perpetuals/cancel", "Cancel an order",
		"Cancels one of the authenticated user's open orders or an untriggered stop order.",
		"Sanctum session", [param("order_id", "string", "Yes", "Order identifier to cancel.")],
		{ order_id: "ord_8314" }, ok([], "Order cancelled"),
		{ errors: [{ status: "401", description: "The user is not authenticated." }, ...failed.filter((error) => error.status === "429")] }),
	updateTpSl: ep("POST", "/perpetuals/update-tpsl", "Update position take-profit and stop-loss",
		"Updates the full position's take-profit and stop-loss levels and trigger references.",
		"Sanctum session", [
		param("liquidity_symbol", "string", "Yes", "Market contract symbol."),
		param("tpsl_side", "enum: Buy, Sell", "Yes", "Open position side."),
		param("take_profit", "number ≥ 0", "Required if stop_loss is omitted", "New take-profit level."),
		param("stop_loss", "number ≥ 0", "Required if take_profit is omitted", "New stop-loss level."),
		param("tp_trigger_by", "enum: LastPrice, MarkPrice", "No", "Take-profit reference; defaults to LastPrice."),
		param("sl_trigger_by", "enum: LastPrice, MarkPrice", "No", "Stop-loss reference; defaults to LastPrice."),
	], { liquidity_symbol: "BTCUSDC", tpsl_side: "Buy", take_profit: 62000, stop_loss: 58000, tp_trigger_by: "MarkPrice", sl_trigger_by: "MarkPrice" },
		ok([], "TP/SL updated")),
	closeLimitPosition: ep("POST", "/perpetuals/close-limit-position", "Close a position with a limit order",
		"Places a limit order against a specific position. A non-filled remainder can rest on the book.",
		"Sanctum session", [
		param("pair", "market identifier", "Yes", "Market identifier."),
		param("price", "number ≠ 0", "Yes", "Limit close price."),
		param("amount", "number ≠ 0", "Yes", "Quantity to close."),
		param("position_id", "integer", "Yes", "Position identifier."),
		param("side", "string", "Yes", "Closing order side."),
	], { pair: 12, price: 59950, amount: 0.1, position_id: 891, side: "Sell" },
		ok({ order_status: "resting", filled_volume: "0.000000", remaining_volume: "0.100000", avg_fill_price: "0.00" }, "Position close order processed")),
	closeMarketPosition: ep("POST", "/perpetuals/close-market-position", "Close a position with a market order",
		"Submits an immediate close order for the specified position quantity.",
		"Sanctum session", [
		param("pair", "market identifier", "Yes", "Market identifier."),
		param("amount", "number ≠ 0", "Yes", "Quantity to close."),
		param("position_id", "integer", "Yes", "Position identifier."),
		param("side", "string", "Yes", "Closing order side."),
	], { pair: 12, amount: 0.1, position_id: 891, side: "Sell" },
		ok({ order_status: "filled", filled_volume: "0.100000", remaining_volume: "0.000000", avg_fill_price: "60000.00" }, "Position close order processed")),
	accountData: ep("POST", "/perpetuals/account-data", "Get account trading data",
		"Loads positions and account trading activity for one selected market. Account ownership comes from the authenticated session.",
		"Sanctum session", [param("pair", "market identifier", "Yes", "Market to select.")], { pair: 12 },
		ok({ positions: [{ id: 891, pair: 12, side: "Buy", volume: "0.100000", entry_price: "60000.00", liq_price: "48600.00", positionIM: "1200.00000000", positionMM: "60.00000000", leverage: 5, margin_mode: "isolated", status: 0 }], pnlhistories: [], openorders: [], closed_orders: [], tpsl_closed_orders: [], fills_history: [], funding_payments: [], twap_orders: [], twap_fills: [], crosstype: "cross", leverage: 5, coinone_decimal: 6, cointwo_decimal: 2, crossMargin: { maintenanceMargin: "0.00000000", crossMarginRatio: "0.00" } }, "Account data")),
	balance: ep("POST", "/perpetuals/balance", "Get perpetual account balance",
		"Returns the authenticated user's balance in the selected wallet for the requested coin.",
		"Sanctum session", [param("from_wallet", "enum: spot, perpetuals", "Yes", "Wallet to read."), param("coin_id", "integer or source symbol", "Yes", "Coin identifier used to resolve the currency.")], { from_wallet: "perpetuals", coin_id: 2 },
		ok({ fromBalance: "1000.00000000" }, "Wallet information")),
	walletBalances: ep("POST", "/perpetuals/getWalletBalance", "Get perpetual wallet balances",
		"Returns the authenticated user's perpetual wallet rows, including available, escrowed, and site balances by currency.",
		"Sanctum session", [],
		ok([{ currency: "USDC", balance: "1000.00000000", escrow_balance: "300.00000000", site_balance: "0.00000000" }], "Wallet balances fetched")),
	tradeFee: ep("POST", "/perpetuals/trade-fee", "Get trading fee rates",
		"Returns the account's configured maker and taker fee rates.",
		"Sanctum session", [], {},
		ok({ makerFee: "0.0200", takerFee: "0.0500", volume_30d: "125000.00" }, "Trade fee rates")),
	updateLeverage: ep("POST", "/perpetuals/leverage", "Set market leverage",
		"Updates the selected market leverage, subject to the market tier and account trading rules.",
		"Sanctum session", [param("symbol", "string", "Yes", "Market symbol."), param("pair", "market identifier", "Yes", "Market identifier."), param("leverage", "integer", "Yes", "Requested leverage.")],
		{ symbol: "BTCUSDC", pair: 12, leverage: 5 }, ok([], "Leverage updated")),
	updateMarginMode: ep("POST", "/perpetuals/margin", "Set margin mode",
		"Sets cross or isolated margin mode for the authenticated account.",
		"Sanctum session", [param("type", "enum: cross, isolated", "Yes", "Requested margin mode.")], { type: "isolated" }, ok([], "Margin mode updated")),
	addMargin: ep("POST", "/perpetuals/position/add-margin", "Add isolated position margin",
		"Adds margin to an owned position and recalculates its displayed liquidation price.",
		"Sanctum session", [param("position_id", "integer", "Yes", "Position identifier."), param("amount", "number > 0", "Yes", "Margin amount.")],
		{ position_id: 891, amount: "100.00" }, ok({ position_id: 891, positionIM: "1300.00000000", liq_price: "47600.00", amount: "100.00" }, "Margin added")),
	removeMargin: ep("POST", "/perpetuals/position/remove-margin", "Remove isolated position margin",
		"Removes removable isolated margin while preserving maintenance-margin and leverage-tier requirements.",
		"Sanctum session", [param("position_id", "integer", "Yes", "Position identifier."), param("amount", "number > 0", "Yes", "Margin amount.")],
		{ position_id: 891, amount: "50.00" }, ok({ position_id: 891, positionIM: "1150.00000000", liq_price: "49100.00", amount: "50.00" }, "Margin removed")),
	maxRemovableMargin: ep("POST", "/perpetuals/position/max-removable", "Get maximum removable margin",
		"Returns the largest margin amount that can be removed while maintaining the position's risk and tier requirements.",
		"Sanctum session", [param("position_id", "integer ≥ 1", "Yes", "Position identifier.")], { position_id: 891 },
		ok({ max_removable: "250.00000000" }, "Maximum removable margin")),
	pnlHistory: ep("POST", "/perpetuals/pnlhistories", "Get closed-position PnL history",
		"Returns completed position-history rows and total/limit/offset pagination metadata.",
		"Sanctum session", [
		param("pair", "market identifier or all", "No", "Market filter."),
		param("side", "enum: all, buy, sell", "No", "Position side filter."),
		param("start", "date YYYY-MM-DD", "No", "Inclusive start date in UTC."),
		param("end", "date YYYY-MM-DD", "No", "Inclusive end date in UTC."),
		param("limit", "integer", "No", "Page size; defaults to 10 and is capped at 100."),
		param("offset", "integer", "No", "Number of rows to skip; defaults to 0."),
	], { pair: 12, side: "all", start: "2026-11-01", end: "2026-11-30", limit: 10, offset: 0 },
		ok({ pnlhistories: [{ id: 4201, pair: 12, side: "Buy", volume: "0.100000", entry_price: "60000.00", exit_price: "61000.00", closedPnl: "97.00000000", status: 1, created_at: "2026-11-05T12:00:00Z" }], allpair: [], total: 1, limit: 10, offset: 0 }, "Position PnL history")),
	openOrdersHistory: ep("POST", "/perpetuals/openorders", "Get open order history",
		"Returns live orders and stop orders that have not yet triggered.",
		"Sanctum session", [
		param("pair", "market identifier or all", "No", "Market filter."),
		param("side", "enum: all, buy, sell", "No", "Order side filter."),
		param("order_type", "enum: all, limit, market, twap, stop_limit, stop_market", "No", "Order-type filter."),
		param("internal_mode", "enum: all, open, close", "No", "Opening or closing order filter."),
		param("start", "date YYYY-MM-DD", "No", "Inclusive UTC start date."),
		param("end", "date YYYY-MM-DD", "No", "Inclusive UTC end date."),
		param("limit", "integer", "No", "Page size; default 10, maximum 100."),
		param("offset", "integer", "No", "Rows to skip; default 0."),
	], { pair: 12, side: "all", order_type: "all", internal_mode: "all", limit: 10, offset: 0 },
		ok({ orders: [{ id: 8314, pair: 12, trade_type: "buy", order_type: 1, price: "59950.00", volume: "0.100000", filled: "0.000000", remaining: "0.100000", status: 0, status_text: "Open", internal_mode: "open", reduceOnly: false, created_at: "2026-11-05T12:00:00Z" }], total: 1, limit: 10, offset: 0 }, "Open order history")),
	closedOrdersHistory: ep("POST", "/perpetuals/closed_orders", "Get market and limit order history",
		"Returns completed or cancelled orders, excluding orders executed by take-profit or stop-loss triggers.",
		"Sanctum session", [
		param("pair", "market identifier or all", "No", "Market filter."),
		param("side", "enum: all, buy, sell", "No", "Order side filter."),
		param("order_type", "enum: all, limit, market, twap, stop_limit, stop_market", "No", "Order-type filter."),
		param("internal_mode", "enum: all, open, close", "No", "Opening or closing order filter."),
		param("start", "date YYYY-MM-DD", "No", "Inclusive UTC start date."),
		param("end", "date YYYY-MM-DD", "No", "Inclusive UTC end date."),
		param("limit", "integer", "No", "Page size; default 10, maximum 100."),
		param("offset", "integer", "No", "Rows to skip; default 0."),
	], { pair: 12, side: "all", order_type: "all", limit: 10, offset: 0 },
		ok({ orders: [{ id: 8200, pair: 12, trade_type: "buy", order_type: 1, price: "59950.00", volume: "0.100000", filled: "0.100000", remaining: "0.000000", status: 1, status_text: "Filled", created_at: "2026-11-05T11:00:00Z" }], total: 1, limit: 10, offset: 0 }, "Order history")),
	tpslHistory: ep("POST", "/perpetuals/tpsl-order-history", "Get TP/SL order history",
		"Returns completed orders whose close_reason identifies a take-profit or stop-loss execution.",
		"Sanctum session", [
		param("pair", "market identifier or all", "No", "Market filter."),
		param("side", "enum: all, buy, sell", "No", "Order side filter."),
		param("internal_mode", "enum: all, open, close", "No", "Opening or closing order filter."),
		param("start", "date YYYY-MM-DD", "No", "Inclusive UTC start date."),
		param("end", "date YYYY-MM-DD", "No", "Inclusive UTC end date."),
		param("limit", "integer", "No", "Page size; default 10, maximum 100."),
		param("offset", "integer", "No", "Rows to skip; default 0."),
	], { pair: 12, side: "all", limit: 10, offset: 0 },
		ok({ orders: [{ id: 8321, pair: 12, trade_type: "sell", order_type: 2, volume: "0.100000", filled: "0.100000", close_reason: "tp", take_profit: "62000.00", status: 1, status_text: "Filled", created_at: "2026-11-05T12:00:00Z" }], total: 1, limit: 10, offset: 0 }, "TP/SL order history")),
	positionHistory: ep("POST", "/perpetuals/getPositionHistory", "Get position history",
		"Returns open positions and closed-position events merged by creation time.",
		"Sanctum session", [
		param("pair", "market identifier or all", "No", "Market filter."),
		param("side", "enum: all, buy, sell", "No", "Position side filter."),
		param("margin_mode", "enum: all, isolated, cross", "No", "Margin mode filter."),
		param("status", "enum: all, open, closed, 0, 1", "No", "Position status filter."),
		param("start", "date YYYY-MM-DD", "No", "Inclusive UTC start date."),
		param("end", "date YYYY-MM-DD", "No", "Inclusive UTC end date."),
		param("limit", "integer", "No", "Page size; default 10, maximum 100."),
		param("offset", "integer", "No", "Rows to skip; default 0."),
	], { pair: 12, status: "all", margin_mode: "all", limit: 10, offset: 0 },
		ok({ positions: [{ id: 891, pair: 12, side: "Buy", volume: "0.100000", entry_price: "60000.00", exit_price: "0.00", closedPnl: "0.00000000", leverage: 5, margin_mode: "isolated", status: 0, created_at: "2026-11-05T12:00:00Z" }], total: 1, limit: 10, offset: 0 }, "Position history")),
	fillsHistory: ep("POST", "/perpetuals/getFillsHistory", "Get fill history",
		"Returns the authenticated account's executed trade fills.",
		"Sanctum session", [
		param("pair", "market identifier or all", "No", "Market filter."),
		param("side", "enum: all, buy, sell", "No", "Fill side filter."),
		param("order_type", "enum: all, limit, market, twap, stop_limit, stop_market", "No", "Fill order-type filter."),
		param("status", "string", "No", "Fill status filter."),
		param("margin_mode", "enum: all, isolated, cross", "No", "Margin-mode filter."),
		param("leverage", "integer", "No", "Leverage filter."),
		param("start", "date YYYY-MM-DD", "No", "Inclusive UTC start date."),
		param("end", "date YYYY-MM-DD", "No", "Inclusive UTC end date."),
		param("limit", "integer", "No", "Page size; default 10, maximum 100."),
		param("offset", "integer", "No", "Rows to skip; default 0."),
	], { pair: 12, side: "all", order_type: "all", limit: 10, offset: 0 },
		ok({ fills: [{ id: 9212, order_id: "ord_8200", pair: 12, trade_type: 1, order_type: 1, exec_price: "60000.00", exec_volume: "0.100000", value: "6000.00000000", commission: "3.00000000", commissionAsset: "USDC", margin_mode: "isolated", leverage: 5, status_text: "Filled", trade_exec_time: "2026-11-05T12:00:00Z" }], total: 1, limit: 10, offset: 0 }, "Fills history")),
	fundingPayments: ep("POST", "/perpetuals/getFundingPaymentsHistory", "Get funding payment history",
		"Returns funding payment ledger entries for the authenticated account.",
		"Sanctum session", [
		param("pair", "market identifier or all", "No", "Market filter."),
		param("direction", "enum: all, paid, received", "No", "Filters payment_amount below zero for paid and zero or above for received."),
		param("start", "date YYYY-MM-DD", "No", "Inclusive UTC start date."),
		param("end", "date YYYY-MM-DD", "No", "Inclusive UTC end date."),
		param("limit", "integer", "No", "Page size; default 10, maximum 100."),
		param("offset", "integer", "No", "Rows to skip; default 0."),
	], { pair: 12, direction: "all", limit: 10, offset: 0 },
		ok({ payments: [{ id: 713, funding_rate_id: 55, position_id: 891, market_id: 12, position_size: "0.10000000", funding_rate: "0.00010000", payment_amount: "-0.60000000", balance_after: "999.40000000", created_at: "2026-11-05T16:00:00Z" }], total: 1, limit: 10, offset: 0 }, "Funding payments history")),
	fundingCurrent: ep("POST", "/perpetuals/funding/current", "Get current funding",
		"Returns the latest settled rate, predicted rate, mark and index prices, and next settlement time.",
		"Public", [param("marketId", "integer", "Yes", "Active market identifier.")], { marketId: 12 },
		ok({ market_id: 12, funding_rate: "0.00010000", predicted_rate: "0.00010000", premium_index: "0.0001000000", mark_price: "60000.00", index_price: "59994.00", last_settlement_at: "2026-11-05T08:00:00Z", next_settlement_at: "2026-11-05T16:00:00Z", next_settlement_in_seconds: 14400 }, "Current funding"),
		{ errors: [{ status: "404", description: "The market is missing or inactive." }, { status: "422", description: "Funding inputs are unavailable or invalid." }] }),
	fundingHistory: ep("POST", "/perpetuals/funding/history", "Get funding rate history",
		"Returns funding-rate records in Laravel paginator format.",
		"Public", [
		param("market_id", "integer", "Yes", "Market identifier."),
		param("per_page", "integer", "No", "Results per page; defaults to 25 and is capped at 100."),
		param("page", "integer", "No", "Paginator page number."),
		param("from", "date", "No", "Inclusive lower date; filtered from the start of the day."),
		param("to", "date", "No", "Inclusive upper date; filtered through the end of the day."),
	], { market_id: 12, per_page: 25, page: 1, from: "2026-11-01", to: "2026-11-30" },
		{ success: true, data: { current_page: 1, data: [{ id: 55, market_id: 12, funding_rate: "0.00010000", premium_index: "0.0001000000", mark_price: "60000.00", index_price: "59994.00", interval_start: "2026-11-05T08:00:00Z", interval_end: "2026-11-05T16:00:00Z" }], first_page_url: "/perpetuals/funding/history?page=1", from: 1, last_page: 1, last_page_url: "/perpetuals/funding/history?page=1", next_page_url: null, path: "/perpetuals/funding/history", per_page: 25, prev_page_url: null, to: 1, total: 1 } },
		{ errors: [{ status: "200", description: "The controller returns the filtered paginator, including an empty data array when no rows match." }] }),
	deposit: ep("POST", "/perpetuals/deposit", "Submit a deposit for verification",
		"Records a submitted chain deposit for backend verification. The server verifies the transaction and calculates the credited amount.",
		"Sanctum session", [
		param("walletAddress", "string", "Yes", "Depositing wallet address."),
		param("asset", "string", "Yes", "Deposit asset."),
		param("sourceChain", "string", "Yes", "Source chain identifier."),
		param("destinationChain", "string", "Yes", "Destination chain identifier."),
		param("burnTx", "string", "Yes", "Transaction identifier submitted for verification."),
		param("amount", "number", "Yes", "Submitted amount."),
		param("approveTx", "string", "No", "Approval transaction identifier."),
		param("permitSignature", "string", "No", "Permit signature."),
		param("forwardTxHash", "string", "No", "Forwarding transaction identifier."),
		param("approvalReused", "boolean", "No", "Whether an existing approval was reused."),
		param("maxFee", "number", "No", "Reported protocol/network fee metadata."),
		param("totalAmount", "number", "No", "Reported gross total; the backend calculates the credit."),
	], { walletAddress: "0x1234567890abcdef1234567890abcdef12345678", asset: "USDC", sourceChain: "ethereum", destinationChain: "perpetuals", burnTx: "0xabc123...", amount: "100.00", approveTx: "0xdef456...", approvalReused: false, maxFee: "0.10", totalAmount: "100.00" },
		ok({ deposit_id: 4301, status: "pending_verification", amount: "100.00000000", burn_tx: "0xabc123..." }, "Deposit submitted for verification"),
		{ errors: [{ status: "401", description: "The user is not authenticated." }, { status: "403", description: "Account or KYC restrictions prevent the deposit." }, ...failed.slice(1)] }),
	withdraw: ep("POST", "/perpetuals/withdraw", "Request a withdrawal",
		"Creates a pending withdrawal request after validating account balance, margin requirements, withdrawal fee, and destination.",
		"Sanctum session", [
		param("asset", "enum: USDC, USDT", "Yes", "Withdrawal asset."),
		param("source_chain", "string", "Yes", "Source chain identifier."),
		param("source_address", "string", "Yes", "Source wallet address."),
		param("destination_chain", "string", "Yes", "Destination chain identifier."),
		param("destination_address", "string", "Yes", "Receiving wallet address."),
		param("amount", "number > 0", "Yes", "Requested amount."),
		param("withdraw_id", "string", "No", "Client withdrawal identifier when supplied."),
	], { asset: "USDC", source_chain: "perpetuals", source_address: "0x1234567890abcdef1234567890abcdef12345678", destination_chain: "ethereum", destination_address: "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd", amount: "25.00" },
		ok({ withdraw_id: "wd_20261105_001", status: "pending", amount: "25.00000000", platform_fee: "0.25000000", net_amount: "24.75000000" }, "Withdrawal requested"),
		{ errors: [{ status: "401", description: "The user is not authenticated." }, { status: "403", description: "Account or KYC restrictions prevent the withdrawal." }, { status: "422", description: "Asset, amount, balance, destination, cross-margin availability, or fee checks failed." }, ...failed.slice(1)] }),
	depositHistory: ep("POST", "/perpetuals/getDepositHistory", "Get deposit history",
		"Returns the authenticated account's deposit records with limit/offset metadata.",
		"Sanctum session", [
		param("asset", "string or all", "No", "Asset filter."),
		param("status", "0, 1, 2, 3, 4, or all", "No", "Status filter: Pending, Completed, Failed, Manual Review, or Confirming."),
		param("start", "date YYYY-MM-DD", "No", "Inclusive UTC start date."),
		param("end", "date YYYY-MM-DD", "No", "Inclusive UTC end date."),
		param("limit", "integer", "No", "Page size; default 10, maximum 100."),
		param("offset", "integer", "No", "Rows to skip; default 0."),
	], { asset: "USDC", status: "all", limit: 10, offset: 0 },
		ok({ deposits: [{ id: 4301, asset: "USDC", burn_tx: "0xabc123...", wallet_address: "0x1234567890abcdef1234567890abcdef12345678", source_chain: "ethereum", gross_amount: "100.00000000", cctp_fee: "0.10000000", platform_fee: "0.00000000", credited_amount: "99.90000000", status: 0, status_text: "Pending", created_at: "2026-11-05T12:00:00Z" }], total: 1, limit: 10, offset: 0 }, "Deposit history")),
	withdrawHistory: ep("POST", "/perpetuals/withdraw/history", "Get withdrawal history",
		"Returns the authenticated account's withdrawal requests; the history list excludes status 1 records.",
		"Sanctum session", [
		param("asset", "string or all", "No", "Asset filter."),
		param("status", "0, 1, 2, 3, or all", "No", "Status filter: Pending, Processing, Completed, or Failed."),
		param("start", "date YYYY-MM-DD", "No", "Inclusive UTC start date."),
		param("end", "date YYYY-MM-DD", "No", "Inclusive UTC end date."),
		param("limit", "integer", "No", "Page size; default 10, maximum 100."),
		param("offset", "integer", "No", "Rows to skip; default 0."),
	], { asset: "USDC", status: "all", limit: 10, offset: 0 },
		ok({ withdrawals: [{ id: 51, withdraw_id: "wd_20261105_001", asset: "USDC", tx_hash: null, destination_address: "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd", destination_chain: "ethereum", amount: "25.00000000", network_fee: "0.00000000", platform_fee: "0.25000000", net_amount: "24.75000000", status: 0, status_text: "Pending", created_at: "2026-11-05T12:00:00Z" }], total: 1, limit: 10, offset: 0 }, "Withdraw history")),
	withdrawStatus: ep("POST", "/perpetuals/withdraw/status", "Get withdrawal status",
		"Returns the state of a withdrawal request belonging to the authenticated user.",
		"Sanctum session", [param("withdraw_id", "string", "Yes", "Withdrawal identifier.")], { withdraw_id: "wd_20261105_001" },
		ok({ withdraw_id: "wd_20261105_001", status: "pending" }, "Withdrawal status")),
	maxWithdrawable: ep("POST", "/perpetuals/withdraw/max", "Get maximum withdrawable amount",
		"Calculates the amount that can be withdrawn while keeping open cross positions above initial and maintenance margin requirements.",
		"Sanctum session", [param("asset", "enum: USDC, USDT", "Yes", "Wallet asset.")], { asset: "USDC" },
		ok({ max: "500.00000000", free: "750.00000000", limited: true, reason: "open_positions", stale: false, equity: "1200.00000000", required_equity: "700.00000000" }, "Maximum withdrawable amount")),
	twapCreate: ep("POST", "/perpetuals/twap/create", "Create a TWAP order",
		"Schedules a market order to execute in slices over a duration. The order can optionally be triggered by mark price, bounded by a minimum/maximum price, randomized, or reduce-only.",
		"Sanctum session", [
		param("pair", "integer", "Yes", "Active market identifier."),
		param("side", "enum: buy, sell", "Yes", "Order direction."),
		param("amount", "number > 0", "Yes", "Total base-asset quantity."),
		param("duration_days", "integer 0–7", "No", "Duration component."),
		param("duration_hours", "integer 0–23", "No", "Duration component."),
		param("duration_minutes", "integer 0–59", "No", "Duration component."),
		param("leverage", "integer 1–100", "Yes", "Requested leverage."),
		param("margin_mode", "enum: cross, isolated", "Yes", "Margin mode."),
		param("trigger_price", "number > 0", "No", "Optional mark-price trigger."),
		param("limit_price", "number > 0", "No", "Optional maximum price for buys or minimum price for sells."),
		param("reduce_only", "boolean", "No", "Restrict the order to reducing an existing position."),
		param("randomize", "boolean", "No", "Randomize slice timing and sizes; defaults true."),
	], { pair: 12, side: "buy", amount: "0.5", duration_hours: 1, leverage: 5, margin_mode: "isolated", reduce_only: false, randomize: true },
		ok({ order_uid: "twap_8318", status: "pending", total_size: "0.500000", duration_seconds: 3600 }, "TWAP order created"),
		{ errors: [{ status: "401", description: "The user is not authenticated." }, { status: "422", description: "Validation, active-order count, duration, reduce-only, price-band, or trading eligibility checks failed." }, ...failed.slice(1)], notes: ["The total duration must be from 300 seconds through 604800 seconds."] }),
	twapCancel: ep("POST", "/perpetuals/twap/cancel", "Cancel a TWAP order",
		"Stops an active TWAP schedule for the authenticated account.",
		"Sanctum session", [param("order_uid", "string", "Yes", "TWAP order identifier.")], { order_uid: "twap_8318" },
		ok({ order_uid: "twap_8318", status: "cancelled" }, "TWAP order cancelled")),
	twapActiveHistory: ep("POST", "/perpetuals/twap-history/active", "Get active TWAP history",
		"Returns pending-trigger, pending, and running TWAP orders.",
		"Sanctum session", [
		param("pair", "integer or all", "No", "Market filter."),
		param("side", "enum: all, buy, sell", "No", "Side filter."),
		param("status", "string", "No", "Select one of the active statuses."),
		param("start", "date", "No", "Inclusive date range start."),
		param("end", "date", "No", "Inclusive date range end."),
		param("limit", "integer 1–100", "No", "Page size; defaults to 10."),
		param("offset", "integer ≥ 0", "No", "Rows to skip."),
	], { pair: 12, side: "all", limit: 10, offset: 0 }, ok({ total: 1, limit: 10, records: [{ order_uid: "twap_8318", pair: 12, side: "buy", status: "running", total_size: "0.500000", filled_size: "0.120000", trigger_price: null, limit_price: null, created_at: "2026-11-05T12:00:00Z" }] }, "TWAP history")),
	twapHistory: ep("POST", "/perpetuals/twap-history/history", "Get completed TWAP history",
		"Returns completed, cancelled, and expired TWAP orders.",
		"Sanctum session", [
		param("pair", "integer or all", "No", "Market filter."),
		param("side", "enum: all, buy, sell", "No", "Side filter."),
		param("status", "string", "No", "Select one of completed, cancelled, expired."),
		param("start", "date", "No", "Inclusive date range start."),
		param("end", "date", "No", "Inclusive date range end."),
		param("limit", "integer 1–100", "No", "Page size; defaults to 10."),
		param("offset", "integer ≥ 0", "No", "Rows to skip."),
	], { pair: 12, side: "all", limit: 10, offset: 0 }, ok({ total: 1, limit: 10, records: [{ order_uid: "twap_8100", pair: 12, side: "buy", status: "completed", total_size: "0.500000", filled_size: "0.500000", avg_price: "60010.00", created_at: "2026-11-04T12:00:00Z" }] }, "TWAP history")),
	twapFills: ep("POST", "/perpetuals/twap-history/fills", "Get TWAP fills",
		"Returns execution rows associated with TWAP orders.",
		"Sanctum session", [
		param("pair", "integer or all", "No", "Market filter."),
		param("side", "enum: all, buy, sell", "No", "Fill side filter."),
		param("start", "date", "No", "Inclusive date range start."),
		param("end", "date", "No", "Inclusive date range end."),
		param("limit", "integer 1–100", "No", "Page size; defaults to 10."),
		param("offset", "integer ≥ 0", "No", "Rows to skip."),
	], { pair: 12, side: "all", limit: 10, offset: 0 }, ok({ total: 1, limit: 10, records: [{ id: 9212, order_id: "ord_8200", twap_order_uid: "twap_8318", pair: 12, trade_type: "Buy", exec_price: "60000.00", exec_volume: "0.020000", value: "1200.00000000", commission: "0.60000000", commissionAsset: "USDC", created_at: "2026-11-05T12:01:00Z" }] }, "TWAP fills")),
};

const csv = (suffix, header, rows, dateFields = ["start", "end"]) => ({
	csv: {
		contentType: "text/csv",
		contentDisposition: `attachment; filename="bitsbuys_${suffix}.csv"`,
		sample: [header, ...rows].join("\n"),
		dateFields,
	},
});

const csvParams = [
	param("pair", "market identifier or all", "No", "Market filter."),
	param("side", "enum: all, buy, sell", "No", "Side filter."),
	param("order_type", "enum: all, limit, market, twap, stop_limit, stop_market", "No", "Order-type filter where supported."),
	param("internal_mode", "enum: all, open, close", "No", "Opening or closing order filter where supported."),
	param("start", "date YYYY-MM-DD", "No", "Inclusive UTC start date."),
	param("end", "date YYYY-MM-DD", "No", "Inclusive UTC end date."),
];

Object.assign(ENDPOINTS, {
	exportOpenOrders: ep("POST", "/perpetuals/open-orders/download-history", "Export open orders as CSV",
		"Streams matching open orders as a CSV attachment, including resting orders and untriggered stop orders.",
		"Sanctum session", csvParams,
		{ pair: 12, side: "all", start: "2026-11-01", end: "2026-11-30" }, null,
		{
			errors: failed, ...csv("open_order_history",
				"S.No.,Date & Time,Contract,Type,Side,Direction,Leverage,TP/SL,Trigger Conditions,Order Price,Filled Order Amount,Order Value,Reduce Only,Status",
				["1,05/11/2026 12:00:00,BTC/USDC,Limit,Buy,Open,5x,-,-,59950.00 USDC,0.000000 / 0.100000 BTC,5995.00 USDC,No,Open", "2,05/11/2026 12:02:00,BTC/USDC,Stop Market,Sell,Close,5x,-,<= 58000.00 USDC,Market,0.000000 / 0.050000 BTC,--,Yes,Untriggered"])
		}),
	exportOrderHistory: ep("POST", "/perpetuals/order-history/download-history", "Export market and limit order history as CSV",
		"Streams closed order history excluding TP/SL-triggered executions as a CSV attachment.",
		"Sanctum session", csvParams, { pair: 12, side: "all", order_type: "all", start: "2026-11-01", end: "2026-11-30" }, null,
		{
			errors: failed, ...csv("order_history",
				"S.No.,Date & Time,Contract,Type,Side,Direction,Leverage,TP/SL,Trigger Conditions,Order Price,Filled Order Amount,Order Value,Status",
				["1,05/11/2026 11:00:00,BTC/USDC,Limit,Buy,Open,5x,-,-,59950.00 USDC,0.100000 / 0.100000 BTC,5995.00 USDC,Filled", "2,05/11/2026 11:05:00,BTC/USDC,Market,Sell,Close,5x,-,-,Market,0.100000 / 0.100000 BTC,6000.00 USDC,Filled"])
		}),
	exportTpSl: ep("POST", "/perpetuals/tpsl-order-history/download", "Export TP/SL order history as CSV",
		"Streams TP/SL-triggered order history as a CSV attachment.",
		"Sanctum session", csvParams, { pair: 12, side: "all", start: "2026-11-01", end: "2026-11-30" }, null,
		{
			errors: failed, ...csv("tpsl_order_history",
				"S.No.,Date & Time,Contract,Type,Side,Direction,Leverage,TP/SL,Trigger Conditions,Order Price,Filled Order Amount,Order Value,Status",
				["1,05/11/2026 12:00:00,BTC/USDC,Market,Sell,Close,5x,TP: 62000.00 USDC,-,Market,0.100000 / 0.100000 BTC,6200.00 USDC,Filled", "2,05/11/2026 13:00:00,BTC/USDC,Market,Buy,Close,5x,SL: 58000.00 USDC,-,Market,0.050000 / 0.050000 BTC,2900.00 USDC,Filled"])
		}),
	exportPositions: ep("POST", "/perpetuals/positions/download-history", "Export position history as CSV",
		"Streams open positions and closed position events in reverse chronological order.",
		"Sanctum session", [
		param("pair", "market identifier or all", "No", "Market filter."),
		param("side", "enum: all, buy, sell", "No", "Side filter."),
		param("margin_mode", "enum: all, isolated, cross", "No", "Margin-mode filter."),
		param("status", "enum: all, open, closed, 0, 1", "No", "Position status filter."),
		param("start", "date YYYY-MM-DD", "No", "Inclusive UTC start date."),
		param("end", "date YYYY-MM-DD", "No", "Inclusive UTC end date."),
	], { pair: 12, status: "all", start: "2026-11-01", end: "2026-11-30" }, null,
		{
			errors: failed, ...csv("position_history",
				"S.No.,Date & Time,Contract,Side,Margin Mode,Leverage,Entry Price,Exit Price,Position Size,Open Fee,Close Fee,Realized PnL,Status",
				["1,05/11/2026 12:00:00,BTC/USDC,Buy,Isolated,5x,60000.00 USDC,--,0.100000 BTC,3.00 USDC,0.00 USDC,--,Open", "2,05/11/2026 14:00:00,BTC/USDC,Buy,Isolated,5x,60000.00 USDC,61000.00 USDC,0.100000 BTC,3.00 USDC,3.05 USDC,93.95 USDC,Closed"])
		}),
	exportFills: ep("POST", "/perpetuals/fills/download-history", "Export fills as CSV",
		"Streams execution fills, including direction, margin mode, leverage, fill value, fee, and status.",
		"Sanctum session", [
		...csvParams.filter((item) => item.name !== "internal_mode"),
		param("status", "string", "No", "Fill status filter."),
		param("margin_mode", "enum: all, isolated, cross", "No", "Margin-mode filter."),
		param("leverage", "integer", "No", "Leverage filter."),
	],
		{ pair: 12, side: "all", order_type: "all", start: "2026-11-01", end: "2026-11-30" }, null,
		{
			errors: failed, ...csv("fills_history",
				"S.No.,Date & Time,Pair,Type,Side,Direction,Margin Mode,Leverage,Price,Amount,Order Value,Trade Fee,Status",
				["1,05/11/2026 12:00:00,BTC/USDC,Limit,Buy,Open,Isolated,5x,60000.00 USDC,0.100000 BTC,6000.00 USDC,3.00 USDC,Filled", "2,05/11/2026 12:05:00,BTC/USDC,Market,Sell,Close,Isolated,5x,61000.00 USDC,0.100000 BTC,6100.00 USDC,3.05 USDC,Filled"])
		}),
	exportFundingPayments: ep("POST", "/perpetuals/funding-payments/download-history", "Export funding payments as CSV",
		"Streams funding payment ledger rows for the selected filters.",
		"Sanctum session", [param("pair", "market identifier or all", "No", "Market filter."), param("direction", "enum: all, paid, received", "No", "Payment direction filter."), param("start", "date YYYY-MM-DD", "No", "Inclusive UTC start date."), param("end", "date YYYY-MM-DD", "No", "Inclusive UTC end date.")],
		{ pair: 12, direction: "all", start: "2026-11-01", end: "2026-11-30" }, null,
		{
			errors: failed, ...csv("funding_payments_history",
				"S.No.,Date & Time,Contract,Side,Position Size,Funding Rate,Direction,Payment",
				["1,05/11/2026 16:00:00,BTC/USDC,Long,0.100000 BTC,0.0100%,Paid,-0.60 USDC", "2,05/11/2026 16:00:00,BTC/USDC,Short,0.050000 BTC,0.0100%,Received,+0.30 USDC"])
		}),
	exportDeposits: ep("POST", "/perpetuals/deposits/download-history", "Export deposits as CSV",
		"Streams deposit records to a CSV attachment. This export uses from_date and to_date, unlike the JSON history endpoint.",
		"Sanctum session", [param("asset", "string or all", "No", "Asset filter."), param("status", "0, 1, 2, 3, 4, or all", "No", "Deposit status filter."), param("from_date", "date", "No", "Inclusive UTC start date."), param("to_date", "date", "No", "Inclusive UTC end date; must be on or after from_date.")],
		{ asset: "USDC", status: "all", from_date: "2026-11-01", to_date: "2026-11-30" }, null,
		{
			errors: [{ status: "401", description: "The user is not authenticated." }, { status: "422", description: "The status or date range fails validation." }, ...failed.slice(1)], ...csv("bitsbuys_deposit_history",
				"S.No.,Date & Time,Asset,Transaction Hash,Sender Address,Source Chain,Deposited Amount,Network Protocol Fee,Platform Fee,Credited Amount,Status",
				["1,05/11/2026 12:00:00,USDC,0xabc123...,0x1234567890abcdef1234567890abcdef12345678,Ethereum,100.00 USDC,0.10 USDC,0.00 USDC,99.90 USDC,Pending", "2,06/11/2026 09:30:00,USDT,0xdef456...,0x1234567890abcdef1234567890abcdef12345678,Arbitrum,50.00 USDT,0.01 USDT,0.00 USDT,49.99 USDT,Completed"], ["from_date", "to_date"])
		}),
	exportWithdrawals: ep("POST", "/perpetuals/withdraw/download-history", "Export withdrawals as CSV",
		"Streams withdrawal records to a CSV attachment. This export uses from_date and to_date, unlike the JSON history endpoint.",
		"Sanctum session", [param("asset", "string or all", "No", "Asset filter."), param("status", "0, 1, 2, 3, or all", "No", "Withdrawal status filter."), param("from_date", "date", "No", "Inclusive UTC start date."), param("to_date", "date", "No", "Inclusive UTC end date; must be on or after from_date.")],
		{ asset: "USDC", status: "all", from_date: "2026-11-01", to_date: "2026-11-30" }, null,
		{
			errors: [{ status: "401", description: "The user is not authenticated." }, { status: "422", description: "The status or date range fails validation." }, ...failed.slice(1)], ...csv("withdraw_history",
				"S.No.,Date & Time,Asset,Transaction Hash,Withdrawal ID,Receiver Address,Destination Chain,Requested Amount,Network Protocol Fee,Platform Fee,Amount Received,Status",
				["1,05/11/2026 12:00:00,USDC,0x789abc...,wd_20261105_001,0xabcdefabcdefabcdefabcdefabcdefabcdefabcd,Ethereum,25.00 USDC,0.00 USDC,0.25 USDC,24.75 USDC,Pending", "2,06/11/2026 09:30:00,USDT,0x654def...,wd_20261106_002,0xabcdefabcdefabcdefabcdefabcdefabcdefabcd,Arbitrum,50.00 USDT,0.01 USDT,0.10 USDT,49.89 USDT,Completed"], ["from_date", "to_date"])
		}),
	exportTwapActive: ep("POST", "/perpetuals/twap-history/active/download", "Export active TWAP orders as CSV",
		"Downloads active TWAP orders with the selected pair, side, status, and date filters.",
		"Sanctum session", [param("pair", "integer or all", "No", "Market filter."), param("side", "enum: all, buy, sell", "No", "Side filter."), param("status", "string", "No", "Active status filter."), param("start", "date", "No", "Inclusive start date."), param("end", "date", "No", "Inclusive end date.")],
		{ pair: 12, side: "all", start: "2026-11-01", end: "2026-11-30" }, null,
		{
			errors: failed, ...csv("twap_active",
				"S.No.,Date & Time,Contract,Side,Filled / Total,Executed Price,Average Price,Running Time / Total,Trigger Conditions,Max/Min Price,Reduce Only,Status",
				["1,05/11/2026 12:00:00,BTC/USDC,Buy,0.120000 / 0.500000 BTC,60000.00 USDC,60010.00 USDC,00:12:00 / 01:00:00,--,--,No,Running", "2,05/11/2026 13:00:00,BTC/USDC,Sell,0.000000 / 0.250000 BTC,--,--,00:00:00 / 00:30:00,>= 61000.00 USDC,Min: 62000.00 USDC,Yes,Untriggered"])
		}),
	exportTwapHistory: ep("POST", "/perpetuals/twap-history/history/download", "Export TWAP order history as CSV",
		"Downloads completed, cancelled, or expired TWAP orders.",
		"Sanctum session", [param("pair", "integer or all", "No", "Market filter."), param("side", "enum: all, buy, sell", "No", "Side filter."), param("status", "string", "No", "History status filter."), param("start", "date", "No", "Inclusive start date."), param("end", "date", "No", "Inclusive end date.")],
		{ pair: 12, side: "all", start: "2026-11-01", end: "2026-11-30" }, null,
		{
			errors: failed, ...csv("twap_history",
				"S.No.,Date & Time,Contract,Side,Filled / Total,Executed Price,Average Price,Total Run Time,Trigger Conditions,Max/Min Price,Reduce Only,Randomize,Status",
				["1,04/11/2026 12:00:00,BTC/USDC,Buy,0.500000 / 0.500000 BTC,60010.00 USDC,60010.00 USDC,01:00:00,--,--,No,Yes,Completed", "2,04/11/2026 13:00:00,BTC/USDC,Sell,0.100000 / 0.250000 BTC,60500.00 USDC,60500.00 USDC,00:10:00,--,Min: 60000.00 USDC,Yes,No,Terminated"])
		}),
	exportTwapFills: ep("POST", "/perpetuals/twap-history/fills/download", "Export TWAP fills as CSV",
		"Downloads execution fills belonging to TWAP orders.",
		"Sanctum session", [param("pair", "integer or all", "No", "Market filter."), param("side", "enum: all, buy, sell", "No", "Side filter."), param("start", "date", "No", "Inclusive start date."), param("end", "date", "No", "Inclusive end date.")],
		{ pair: 12, side: "all", start: "2026-11-01", end: "2026-11-30" }, null,
		{
			errors: failed, ...csv("twap_fills",
				"S.No.,Date & Time,Contract,Direction,Price,Size,Order Value,Fee",
				["1,05/11/2026 12:01:00,BTC/USDC,Buy,60000.00 USDC,0.020000 BTC,1200.00 USDC,0.60 USDC", "2,05/11/2026 12:02:00,BTC/USDC,Buy,60020.00 USDC,0.020000 BTC,1200.40 USDC,0.60 USDC"])
		}),
	markChannel: ep("WS", "perpetual.markPrice-update", "Subscribe to mark-price updates",
		"Receives mark-price updates for active perpetual markets.",
		"Public broadcast channel", [param("channel", "string", "Yes", "perpetual.markPrice-update"), param("event", "string", "Yes", "update")], undefined,
		{ status: "reload", updated_at: "2026-11-05T12:00:00Z", pairs: [{ pair_id: 12, mark_price: "60000.00", live_price: "60001.00", updated_at: "2026-11-05T12:00:00Z" }] },
		{ samples: { javascript: 'const channel = pusher.subscribe("perpetual.markPrice-update");\nchannel.bind("update", (event) => {\n  console.log(event.pairs);\n});' }, errors: [{ status: "Connection", description: "A working broadcast driver and client configuration are required." }] }),
});

export const CONTENT = {
	"about-bitsbuys": {
		sections: [
			{
				type: "text", id: "about-platform", title: "What is BitsBuys?", paragraphs: [
					"BitsBuys Perpetuals is a markets product for trading perpetual contracts. The product surface includes market prices and books, leveraged long and short positions, order and fill history, funding settlements, and wallet deposits and withdrawals.",
					"Market data is publicly readable. Trading and account data are associated with the authenticated BitsBuys account.",
				]
			},
			{
				type: "h3", id: "architecture", title: "Technical overview", paragraphs: [
					"The Laravel API serves the documented perpetual routes. A transactional matching engine processes market, limit, stop, and scheduled TWAP orders; its fills update order history and positions as part of the trading flow.",
					"Oracle observations, order-book midpoint, and smoothed trades feed the mark-price calculation. Funding uses mark and index prices. Account updates are published through configured broadcast channels.",
					"Deposit requests are verified server-side before account credit. Withdrawals are recorded as pending and processed through the configured chain settlement flow.",
				]
			},
			{
				type: "list", id: "product-areas", title: "Product areas", items: [
					{ term: "Markets", definition: "Active perpetual markets, book levels, candles, recent trades, mark and oracle prices." },
					{ term: "Trading", definition: "Market, limit, stop-market, stop-limit, TP/SL, reduce-only, and time-sliced TWAP orders." },
					{ term: "Risk", definition: "Isolated or cross margin, leverage tiers, margin requirements, and liquidation monitoring." },
					{ term: "Account", definition: "Positions, orders, fills, PnL, funding payments, deposits, withdrawals, and CSV downloads." },
				]
			},
		]
	},
	"getting-started": {
		sections: [
			{
				type: "text", id: "connect-sign-in", title: "Connect a wallet and sign in", paragraphs: [
					"Connect an EVM or Solana wallet in BitsBuys. The app requests a one-time nonce, asks the wallet to sign the BitsBuys sign-in message, verifies the signature, and establishes the app session.",
					"Keep the signing prompt and connected account address in view. The nonce expires after five minutes and is consumed after successful verification.",
				]
			},
			{
				type: "list", id: "first-trade", title: "Fund the account and place a first trade", items: [
					{ term: "Deposit", definition: "Choose an asset and supported route in the app, complete the wallet transaction, and wait for server-side verification and account credit." },
					{ term: "Choose a market", definition: "Review the market's mark, oracle, order book, contract precision, funding rate, and leverage tiers." },
					{ term: "Set risk", definition: "Choose isolated or cross margin and a leverage value permitted by the market's notional tier." },
					{ term: "Submit an order", definition: "Choose market, limit, stop-market, stop-limit, or TWAP. Review quantity, price, and any TP/SL or reduce-only settings before confirmation." },
					{ term: "Manage or close", definition: "Track fills and position margin. Close with a market or limit order, or configure TP/SL triggers." },
					{ term: "Withdraw", definition: "Request an available amount to a supported destination. The server applies fees and cross-margin risk checks before processing." },
				]
			},
			{ type: "callout", id: "network-mode", title: "Network selection", body: "The frontend selects its wallet chain configuration through NEXT_PUBLIC_NETWORK_ENV. Use the network currently configured for the BitsBuys deployment and check the asset and chain choices shown in the app before sending funds.", tone: "info" },
			{
				type: "text", id: "api-conventions", title: "API request conventions", paragraphs: [
					"Laravel routes use the API base URL configured by NEXT_PUBLIC_BACKEND_URL. Most account actions are JSON POST requests. Authenticated browser calls use the BitsBuys session and the XSRF token.",
					"Market identifiers and price/quantity precision are market-specific. Use the market data response rather than hard-coding precision or leverage.",
				]
			},
		]
	},
	"trading-overview": {
		sections: [
			{
				type: "text", id: "trading-overview", title: "Trading on BitsBuys", paragraphs: [
					"BitsBuys supports market and limit execution, conditional stop orders, position TP/SL, and TWAP scheduling. Orders are checked against market availability, account eligibility, available margin, leverage tiers, and price guards.",
					"Each market has one-way position accounting: a user-created opening order cannot silently reverse an existing opposite-side position. Reduce-only is the explicit path for reducing exposure.",
				]
			},
			{
				type: "list", id: "trading-rules", title: "Core behavior", items: [
					{ term: "Market orders", definition: "Match immediately against available liquidity; the unmatched remainder is cancelled (IOC)." },
					{ term: "Limit orders", definition: "Execute at eligible prices and leave eligible unfilled quantity resting (GTC)." },
					{ term: "Stop orders", definition: "Remain untriggered until mark price crosses stop_price, then enter the matching flow as a market or limit order." },
					{ term: "Reduce-only", definition: "Requires an opposite-side open position, cannot increase or reverse it, and is capped to the remaining position size." },
					{ term: "Order time in force", definition: "The engine uses IOC for market orders and GTC for resting limit and stop orders; there is no user-selectable time-in-force field on these routes." },
					{ term: "TWAP", definition: "Splits a requested total quantity into scheduled slices across a 5-minute to 7-day duration, with optional trigger, price bound, randomization, and reduce-only behavior." },
				]
			},
			{
				type: "table", id: "trading-options", title: "Order options", headers: ["Option", "Accepted values", "Behavior"], rows: [
					["Margin mode", "isolated, cross", "Isolated margin is position-specific; cross risk is pooled by collateral currency."],
					["TP/SL trigger reference", "LastPrice, MarkPrice", "Each trigger can select its own reference; defaults are LastPrice."],
					["Reduce-only", "boolean", "Only decreases an existing opposite-side position; rejected if no eligible position exists."],
					["Stop order kind", "stop_market, stop_limit", "Stop-market enters a market match; stop-limit enters with the supplied limit price."],
					["TWAP price bound", "limit_price", "For a buy, the bound is a maximum; for a sell, it is a minimum."],
				]
			},
		]
	},
	"order-types": {
		sections: [
			{
				type: "list", id: "order-types", title: "Order types", items: [
					{ term: "Market", definition: "An order that executes immediately against the best available opposing liquidity. Any quantity that cannot be matched, for example when the slippage guard stops matching, is cancelled rather than left resting." },
					{ term: "Limit", definition: "An order that executes at the selected limit price or better. Quantity that cannot be matched immediately rests on the order book until it is filled or cancelled." },
					{ term: "Stop Market", definition: "A market order that is activated when the mark price reaches the selected trigger price. A buy stop must be placed above the current mark price, and a sell stop below it." },
					{ term: "Stop Limit", definition: "A limit order that is activated when the mark price reaches the selected trigger price. It requires both a trigger price (stop_price) and a limit price (price). Once triggered, it rests on the book at the limit price if it cannot fill immediately." },
					{ term: "TWAP", definition: "A large order divided into smaller suborders and executed over a chosen running time instead of all at once." },
					{
						term: "TWAP options", definition: "Settings available when creating a TWAP order:", children: [
							{ term: "Running time", definition: "Set in days, hours and minutes. The total must be between 5 minutes and 7 days." },
							{ term: "Randomize", definition: "If enabled, slice timing and sizes are varied instead of being perfectly uniform. Enabled by default." },
							{ term: "Trigger price", definition: "The TWAP order is activated only when the mark price reaches this price. Until then it stays pending trigger." },
							{ term: "Max/Min price", definition: "Acts as a limit price for the TWAP (limit_price). Suborders do not fill at a price worse than this value: above it for buys, below it for sells." },
							{ term: "Reduce only", definition: "Restricts every suborder to reducing an existing opposite-side position." },
						]
					},
				]
			},
			{
				type: "text", id: "twap-details", title: "TWAP details", paragraphs: [
					"A TWAP order is created with a total base-asset amount, a side, leverage, a margin mode and a running time. The total amount is spread across the running time, so a larger order over a shorter duration is executed in larger or more frequent suborders than a smaller order over a longer duration. Each suborder executes as a market order and is subject to the market's price guards.",
					"A TWAP moves through these statuses: pending trigger (a trigger price is set but not reached), pending, running, and then completed, cancelled or expired. You can cancel an active TWAP at any time; quantity already filled is kept and appears in TWAP fills.",
				]
			},
			{
				type: "table", id: "twap-example", title: "TWAP example", headers: ["Input", "Value"], rows: [
					["Market / side", "BTC/USDC, buy"],
					["Total amount", "0.5 BTC"],
					["Running time", "1 hour"],
					["Max price", "61,000 USDC"],
					["Result", "The 0.5 BTC is executed in slices over the hour. Slices are skipped while the market price is above 61,000 USDC. The order shows as running until completed, cancelled or expired."],
				]
			},
			{
				type: "list", id: "order-options", title: "Order options", items: [
					{ term: "Reduce Only", definition: "An order that reduces a current position instead of opening a new position in the opposite direction. It is rejected if there is no opposite-side position, and its quantity is capped to the remaining position size." },
					{ term: "Good Til Cancel (GTC)", definition: "Applied to limit and stop-limit orders. The order rests on the order book until it is filled or cancelled." },
					{ term: "Immediate or Cancel (IOC)", definition: "Applied to market orders. Whatever cannot be filled immediately is cancelled." },
					{ term: "Take Profit", definition: "A trigger that closes the position when the Take Profit (TP) price is reached. It can be attached when placing a market or limit order, or set later on an open position." },
					{ term: "Stop Loss", definition: "A trigger that closes the position when the Stop Loss (SL) price is reached, limiting the loss on the position." },
					{ term: "Trigger reference", definition: "Each TP and SL can trigger from LastPrice or MarkPrice (tp_trigger_by, sl_trigger_by). The default is LastPrice." },
					{ term: "Margin mode and leverage", definition: "Every order carries a margin mode (isolated or cross) and a leverage value, which is clamped to the market's leverage tier." },
				]
			},
			{ type: "callout", id: "tpsl-note", title: "TP and SL execution", body: "TP and SL orders are used to set targets and protect profits or limit losses on a position. When triggered they execute as market orders, and the resulting orders appear in TP/SL order history with close_reason set to tp or sl." },
		]
	},
	"margining": {
		sections: [
			{
				type: "text", id: "margin-modes", title: "Isolated and cross margin", paragraphs: [
					"Isolated margin assigns the position its own initial margin, maintenance margin, and liquidation price. Adding or removing margin affects that position's liquidation estimate.",
					"Cross margin evaluates all open cross positions that share the quote collateral currency. It combines wallet collateral, position escrow, accrued open fees, unrealized PnL, and maintenance margin.",
				]
			},
			{
				type: "formula", id: "initial-margin", title: "Initial margin", formula: "positionNotional = volume × entryPrice\ninitialMargin = positionNotional ÷ appliedLeverage", variables: [
					{ name: "volume", definition: "Position size in base-asset units." },
					{ name: "entryPrice", definition: "Position's weighted average entry price." },
					{ name: "appliedLeverage", definition: "Requested leverage after the market notional tier clamps it." },
				], example: "For 0.25 BTC at 60,000 USDC and 5x leverage: notional = 0.25 × 60,000 = 15,000 USDC; initial margin = 15,000 ÷ 5 = 3,000 USDC.", precision: "Position accounting uses BCMath helpers with scale 8 by default; input quantity and price are normalized to market precision."
			},
			{
				type: "formula", id: "maintenance-margin", title: "Tiered maintenance margin", formula: "maintenanceMargin = max(0, notional × tierMaintenanceRate − tierMaintenanceAmount)\nnotional = volume × currentMarkPrice", variables: [
					{ name: "tierMaintenanceRate", definition: "The maintenance rate for the tier selected from the current notional." },
					{ name: "tierMaintenanceAmount", definition: "The tier offset used to keep the requirement continuous at tier boundaries." },
				], example: "For a notional of 15,000 USDC in a tier configured with a 1% maintenance rate and zero offset: maintenance margin = 15,000 × 0.01 − 0 = 150 USDC.", precision: "Maintenance margin is recalculated from mark notional for cross risk. The rates and offsets are per-market configuration values; the example tier values illustrate the implementation, not a market schedule."
			},
			{
				type: "formula", id: "cross-margin-ratio", title: "Cross-margin ratio", formula: "crossEquity = crossCollateral + totalUnrealizedPnL\ncrossMarginRatio = totalMaintenanceMargin ÷ crossEquity\nif crossEquity ≤ 0: crossMarginRatio = 1", variables: [
					{ name: "crossCollateral", definition: "Free wallet balance + escrowed cross-position margin − open fees accrued on those positions." },
					{ name: "totalUnrealizedPnL", definition: "Sum of each open cross position's mark-to-entry PnL." },
					{ name: "totalMaintenanceMargin", definition: "Sum of tiered maintenance margin at each position's current mark notional." },
				], example: "With 2,000 USDC collateral, +100 USDC unrealized PnL, and 105 USDC total maintenance margin: equity = 2,100 USDC and ratio = 105 ÷ 2,100 = 0.05 (5%).", precision: "The live risk calculation skips stale mark contributions to unrealized PnL and uses stored maintenance margin for those positions. A ratio at or above 1 is liquidatable."
			},
			{
				type: "table", id: "leverage-tiers", title: "Leverage tiers", headers: ["Tier input", "Effect"], rows: [
					["Notional floor and cap", "Select which market leverage tier applies to the order or position."],
					["Maximum leverage", "Caps the requested leverage for the selected notional."],
					["Maintenance rate and offset", "Set continuous tiered maintenance margin for that notional band."],
				]
			},
		]
	},
	"liquidations": {
		sections: [
			{
				type: "text", id: "liquidation-overview", title: "Liquidation monitoring", paragraphs: [
					"Liquidation risk is evaluated from mark prices and maintenance requirements. Isolated positions are evaluated against their own margin. Cross positions are evaluated together in their quote-currency collateral pool.",
					"The displayed cross liquidation price is a per-position estimate holding other positions' marks fixed; the liquidation engine makes its decision from the live account-wide risk ratio.",
				]
			},
			{
				type: "formula", id: "isolated-liquidation", title: "Isolated liquidation price", formula: "marginPerUnit = (initialMargin − maintenanceMargin) ÷ volume\nBuy liquidation price = entryPrice − marginPerUnit\nSell liquidation price = entryPrice + marginPerUnit", variables: [
					{ name: "initialMargin", definition: "The position's initial margin after fills and margin adjustments." },
					{ name: "maintenanceMargin", definition: "Tiered maintenance margin at the position notional." },
				], example: "For a 0.10 BTC buy at 60,000 USDC, 5x leverage, 1,200 USDC initial margin and 60 USDC maintenance margin: (1,200 − 60) ÷ 0.10 = 11,400; displayed liquidation price = 60,000 − 11,400 = 48,600 USDC.", precision: "This is the implemented isolated formula; values use the backend BCMath decimal helpers at scale 8. A negative result is returned as 0, meaning no positive liquidation price."
			},
			{
				type: "formula", id: "cross-liquidation-price", title: "Cross liquidation price estimate", formula: "equity = collateral + totalUnrealizedPnL\ntriggerPnL = totalMaintenanceMargin − equity + thisPositionUnrealizedPnL\npriceDelta = triggerPnL ÷ positionVolume\nBuy estimate = entryPrice + priceDelta\nSell estimate = entryPrice − priceDelta", variables: [
					{ name: "collateral", definition: "Free balance plus open-position escrow minus accrued open fees." },
					{ name: "thisPositionUnrealizedPnL", definition: "Current PnL for the position whose displayed price is being estimated." },
					{ name: "totalMaintenanceMargin", definition: "Account-wide maintenance margin for cross positions in the quote currency." },
				], example: "For one 0.10 BTC buy at 60,000 USDC, collateral 1,000 USDC, no other PnL, and maintenance margin 60 USDC: triggerPnL = 60 − 1,000 + 0 = −940; delta = −940 ÷ 0.10 = −9,400; the estimate is 50,600 USDC.", precision: "The value is a display estimate and is refreshed after account changes. If the pool is already at risk or the calculated price is unreachable, the displayed price is 0 and the position receives the corresponding risk status."
			},
			{
				type: "list", id: "liquidation-process", title: "Engine behavior and safeguards", items: [
					{ term: "Cross trigger", definition: "The account is liquidatable when total maintenance margin divided by equity is at least 1." },
					{ term: "Stale marks", definition: "Liquidation risk calculations require fresh mark data; a stale mark prevents a cross liquidation-price display refresh." },
					{ term: "Execution", definition: "Liquidation closes use the matching engine and a separate default maximum slippage of 25%." },
					{ term: "Shortfall", definition: "A loss beyond available position/account collateral is recorded as bad debt and passed to the configured insurance-fund flow." },
				]
			},
		]
	},
	"funding": {
		sections: [
			{
				type: "text", id: "funding-model", title: "Funding settlement", paragraphs: [
					"Funding periodically transfers value between long and short positions. A positive funding rate means long positions pay and short positions receive; a negative rate reverses the direction.",
					"The rate uses mark premium relative to the oracle index, an interest adjustment, and configured minimum and maximum bounds. The market's configured interval determines settlement timing.",
				]
			},
			{
				type: "formula", id: "funding-rate", title: "Funding rate", formula: "currentPremium = (markPrice − indexPrice) ÷ indexPrice\npremiumIndex = historicalPremiumAverage exists ? (historicalPremiumAverage + currentPremium) ÷ 2 : currentPremium\ninterestAdjustment = clamp(interestRate − premiumIndex, minRate, maxRate)\nfundingRate = clamp(premiumIndex + interestAdjustment, minRate, maxRate)", variables: [
					{ name: "historicalPremiumAverage", definition: "Average of stored premium_index samples within the configured premium window." },
					{ name: "clamp(value, minRate, maxRate)", definition: "Bounds the value to the market's configured funding-rate range." },
				], example: "With mark 60,006 USDC, index 60,000 USDC, historical average premium 0, interest 0.0001, and bounds wider than the result: current premium = 0.0001; premium index = (0 + 0.0001) ÷ 2 = 0.00005; interest adjustment = 0.00005; funding rate = 0.0001.", precision: "Intermediate premium calculations compare at scale 12; the API rate is formatted to 8 decimals and premium index to 10. When no stored sample exists, premiumIndex equals currentPremium."
			},
			{
				type: "formula", id: "funding-payment", title: "Funding payment", formula: "signedPositionSize = Buy ? volume : −volume\npaymentAmount = −(signedPositionSize × markPrice × fundingRate)", variables: [
					{ name: "signedPositionSize", definition: "Positive for a Buy/long position and negative for a Sell/short position." },
					{ name: "fundingRate", definition: "The rate recorded for the settlement interval." },
				], example: "For a 0.10 BTC long at a 60,000 USDC mark and funding rate 0.0001: payment = −(0.10 × 60,000 × 0.0001) = −0.60 USDC. A 0.10 BTC short receives +0.60 USDC.", precision: "The settlement payment is calculated using BCMath at scale 8 and recorded with the funding rate and signed position size."
			},
			{ type: "callout", id: "funding-schedule", title: "Settlement schedule", body: "The settlement interval is market-configured. The funding-current response reports the last and next settlement timestamps and seconds remaining; use that response as the schedule for the selected market.", tone: "info" },
		]
	},
	"fees": {
		sections: [
			{
				type: "text", id: "fee-model", title: "Maker and taker fees", paragraphs: [
					"Each fill is charged once using the applicable user's maker or taker rate at execution. The fee is based on the fill's price and quantity and is stored with the execution.",
					"Fees for building a position are recorded as open fees. On a partial close, the matching share of accumulated open fees and the actual closing fee are deducted from the realized result; a full close releases the full remaining open-fee amount.",
				]
			},
			{
				type: "formula", id: "fee-per-fill", title: "Fill fee", formula: "feeRate = configuredFeePercent ÷ 100\nfillNotional = fillPrice × fillVolume\nfillFee = fillNotional × feeRate", variables: [
					{ name: "configuredFeePercent", definition: "The account's maker or taker fee percentage selected for this fill." },
					{ name: "fillVolume", definition: "Quantity executed in this fill, not the original order quantity." },
				], example: "For a 0.10 BTC fill at 60,000 USDC and a 0.05% taker rate: notional = 6,000 USDC; fee rate = 0.0005; fee = 6,000 × 0.0005 = 3 USDC.", precision: "The backend converts percentages to decimal rates and uses BCMath helpers at scale 8 by default."
			},
			{
				type: "formula", id: "pretrade-cost", title: "Pre-trade cost estimate", formula: "initialMargin = (price × volume) ÷ leverage\nfeeOpen = (price × volume) × takerRate\nlongBankruptcyPrice = price × (leverage − 1) ÷ leverage\nshortBankruptcyPrice = price × (leverage + 1) ÷ leverage\nfeeClose = volume × bankruptcyPrice × takerRate\nestimatedCost = initialMargin + feeOpen + feeClose", variables: [
					{ name: "takerRate", definition: "Account taker percentage divided by 100." },
					{ name: "bankruptcyPrice", definition: "Side-specific price used only for the close-fee estimate." },
				], example: "At 60,000 USDC, 0.10 BTC, 5x leverage, and a 0.05% taker rate: initial margin = 1,200; opening fee = 3; long bankruptcy price = 48,000; estimated close fee = 2.40; total estimated cost = 1,205.40 USDC.", precision: "The estimate uses the taker rate for both fee legs and scale-8 decimal calculations. Actual fills use the maker or taker rate applicable to each execution."
			},
			{ type: "callout", id: "fee-preview-note", title: "Estimate versus actual charges", body: "A position may be built from several fills at different prices and fee roles. The pre-trade estimate is therefore not a quote or a guaranteed final fee.", tone: "info" },
		]
	},
	"positions-pnl": {
		sections: [
			{
				type: "text", id: "position-accounting", title: "Position accounting", paragraphs: [
					"BitsBuys maintains one open position per user and market. Additional fills on the same side increase size and recalculate weighted average entry; an opposite-side fill reduces or closes the position. If the fill exceeds the open size, the remainder opens a new position in the other direction.",
					"Partial closes write a closed-position history event for the quantity closed and leave the remaining volume at the existing entry price.",
				]
			},
			{
				type: "formula", id: "average-entry", title: "Weighted average entry", formula: "newEntryPrice = (oldVolume × oldEntryPrice + fillVolume × fillPrice) ÷ (oldVolume + fillVolume)", variables: [
					{ name: "oldVolume", definition: "Position quantity before the additional fill." },
					{ name: "fillVolume", definition: "Additional same-side execution quantity." },
				], example: "Add 0.05 BTC at 63,000 USDC to an existing 0.10 BTC position entered at 60,000: new total = 0.10 × 60,000 + 0.05 × 63,000 = 9,150; new quantity = 0.15; average entry = 9,150 ÷ 0.15 = 61,000 USDC.", precision: "PositionService computes total value and divides using BCMath helpers at default scale 8."
			},
			{
				type: "formula", id: "unrealized-pnl", title: "Unrealized PnL", formula: "Buy UPL = volume × (markPrice − entryPrice)\nSell UPL = volume × (entryPrice − markPrice)", variables: [
					{ name: "markPrice", definition: "Current BitsBuys mark price for the selected market." },
				], example: "A 0.10 BTC buy entered at 60,000 USDC with mark at 61,000 has unrealized PnL = 0.10 × (61,000 − 60,000) = +100 USDC. The equivalent sell position has −100 USDC.", precision: "The position risk service uses BCMath math with scale 8 by default."
			},
			{
				type: "formula", id: "realized-pnl", title: "Realized and closed PnL", formula: "Buy rawRealizedPnL = closeVolume × (exitPrice − entryPrice)\nSell rawRealizedPnL = closeVolume × (entryPrice − exitPrice)\nclosedPnl = rawRealizedPnL − proportionalOpenFee − actualCloseFee", variables: [
					{ name: "proportionalOpenFee", definition: "For a partial close: stored open_fee × closeVolume ÷ currentPositionVolume. A full close uses all remaining open_fee." },
					{ name: "actualCloseFee", definition: "Fee calculated for the closing fill or fills." },
				], example: "Close 0.04 BTC from a long entered at 60,000 at 61,000: raw realized PnL = 0.04 × 1,000 = 40 USDC. If the proportional open fee is 1.20 USDC and the close fee is 1.22 USDC, closed PnL = 40 − 1.20 − 1.22 = 37.58 USDC.", precision: "Funding is settled to the wallet/payment ledger separately. PositionService stores raw position PnL and fee components as decimal strings at scale 8."
			},
		]
	},
	"mark-oracle": {
		sections: [
			{
				type: "text", id: "price-inputs", title: "Price inputs", paragraphs: [
					"Oracle index price combines available configured oracle feed observations. Mark price combines an oracle-plus-basis value with a fresh book midpoint and a smoothed recent trade when those signals are available.",
					"Price inputs are used for mark-based risk and funding calculations. Last trade, mark price, and oracle index price are distinct fields and should not be treated as interchangeable.",
				]
			},
			{
				type: "formula", id: "oracle-median", title: "Oracle index price", formula: "one observation: indexPrice = observation\nodd count: indexPrice = middle sorted observation\neven count: indexPrice = (middleLow + middleHigh) ÷ 2", variables: [
					{ name: "observations", definition: "Successfully fetched and parsed prices from configured feeds." },
				], example: "For 59,980, 60,000, and 60,020 USDC, the median is 60,000 USDC. For 59,990 and 60,010, the midpoint is also 60,000 USDC.", precision: "Oracle values are sorted and compared at decimal scale 12. An even-set midpoint divides at scale 8; a single value is returned unchanged. An empty set has no fresh computed index."
			},
			{
				type: "formula", id: "mark-price", title: "Mark price", formula: "bookMid = (bestBid + bestAsk) ÷ 2\nsmoothedTrade = alpha × lastTrade + (1 − alpha) × previousSmoothedTrade\nbasisRaw = bookMid − oraclePrice\nbasisAlpha = 1 − exp(−ln(2) × tickSeconds ÷ halfLifeSeconds)\nbasis = clamp(basisAlpha × basisRaw + (1 − basisAlpha) × previousBasis, −oraclePrice × maxBasisBps ÷ 10000, oraclePrice × maxBasisBps ÷ 10000)\noracleComponent = oraclePrice + basis\nmark = median(available oracleComponent, fresh bookMid, fresh smoothedTrade)", variables: [
					{ name: "alpha", definition: "Trade EMA coefficient; default 0.2." },
					{ name: "tickSeconds / halfLifeSeconds", definition: "Basis update cadence and half-life; defaults are 3 and 3,600 seconds." },
					{ name: "maxBasisBps", definition: "Basis clamp; default 20 basis points." },
				], example: "With bid 59,990, ask 60,010, index 60,000, previous basis 0, and a 20 bp clamp: book midpoint = 60,000 and raw basis = 0. With last trade 60,050, previous smoothed trade 60,000, and alpha 0.2: smoothed trade = 60,010. Available candidates are 60,000, 60,000, and 60,010; mark = 60,000.", precision: "Book and trade signals older than 300 seconds are excluded by default. If the oracle is unavailable but a book is available, mark uses the configured book/trade weighted blend (defaults 0.5/0.5); without a book it uses a real smoothed trade input. Decimal math defaults to BCMath scale 8, with scale 12 comparisons."
			},
		]
	},
	"price-guards": {
		sections: [
			{
				type: "text", id: "price-guard-overview", title: "Price bands and slippage", paragraphs: [
					"Trading requests are checked against market price bands and require a usable mark reference. Stop trigger and stop-limit prices are checked against a sanity range before the stop is accepted.",
					"For a market match, each resting counterparty price is compared with the mark captured when matching starts. Matching halts when the absolute price difference exceeds the configured market slippage percentage.",
				]
			},
			{
				type: "formula", id: "slippage-formula", title: "Slippage guard", formula: "slippagePercent = abs((restingPrice − markAtEntry) ÷ markAtEntry × 100)\nstop matching when slippagePercent > maxSlippagePercent", variables: [
					{ name: "restingPrice", definition: "Price of the opposing resting order being considered for a fill." },
					{ name: "markAtEntry", definition: "Mark reference captured at the start of the matching cycle." },
					{ name: "maxSlippagePercent", definition: "Default 5% for market orders; liquidation matching uses a separate default 25%." },
				], example: "With mark 60,000 USDC and a 5% cap, a resting price of 62,400 has 4% slippage and is within the cap. A price of 63,100 has about 5.17% slippage and stops further matching.", precision: "The engine compares decimal values with BCMath and halts when slippage is strictly greater than the cap. Market orders cancel their unmatched remainder."
			},
			{
				type: "list", id: "price-guard-effects", title: "What the guards mean", items: [
					{ term: "Partial market fill", definition: "A market order can fill part of its amount before the guard stops subsequent matches." },
					{ term: "Limit price", definition: "A limit order still obeys its own limit price and can rest if matching does not complete." },
					{ term: "Stop trigger", definition: "Buy stop triggers must be above current mark; sell stop triggers must be below current mark at creation." },
					{ term: "Liquidation", definition: "Liquidation matching has a wider dedicated cap so risk reductions can proceed through a wider price range." },
				]
			},
		]
	},
	"transfers": {
		sections: [
			{
				type: "text", id: "deposit-flow", title: "Deposits", paragraphs: [
					"USDC and USDT deposits include asset and source/destination chain identifiers and a transaction reference. The backend verifies the submitted chain transaction and calculates gross amount, network/protocol fees, platform fee, and credited amount.",
					"Deposit history status values are 0 Pending, 1 Completed, 2 Failed, 3 Manual Review, and 4 Confirming. A submitted request is not a credited balance until verification completes.",
				]
			},
			{
				type: "text", id: "withdraw-flow", title: "Withdrawals", paragraphs: [
					"Withdrawal requests support USDC and USDT and include source/destination chains and wallet addresses. The backend calculates the fee and net amount and creates a pending withdrawal record for processing.",
					"Open cross positions restrict withdrawals to available free balance and risk headroom. The maximum-withdrawable check excludes positive unrealized PnL and includes negative unrealized PnL; stale risk marks can reduce the maximum to zero.",
				]
			},
			{
				type: "table", id: "supported-transfer-networks", title: "Networks shown by the wallet flow", headers: ["Asset", "Testnet", "Mainnet"], rows: [
					["USDC", "Sepolia, Arbitrum Sepolia, Base Sepolia", "Ethereum, Arbitrum One, Base"],
					["USDT", "Sepolia, Arbitrum Sepolia, BNB Testnet, Base Sepolia", "Ethereum, Arbitrum One, BNB Chain, Base"],
				]
			},
			{
				type: "table", id: "transfer-statuses", title: "Transfer status labels", headers: ["Transfer", "Code", "Label"], rows: [
					["Deposit", "0", "Pending"], ["Deposit", "1", "Completed"], ["Deposit", "2", "Failed"], ["Deposit", "3", "Manual Review"], ["Deposit", "4", "Confirming"],
					["Withdrawal", "0", "Pending"], ["Withdrawal", "1", "Processing"], ["Withdrawal", "2", "Completed"], ["Withdrawal", "3", "Failed"],
				]
			},
		]
	},
	"api-authentication": {
		sections: [
			{
				type: "text", id: "auth-overview", title: "Authentication model", paragraphs: [
					"Wallet sign-in uses the Next.js nonce and signature verification routes. Authenticated Laravel operations use the BitsBuys Sanctum session; browser requests include credentials and the XSRF token.",
					"Wallet verification returns the verified address and wallet type. Trading requests use the established account session; they are not authorized by repeating the wallet signature on every request.",
				]
			},
			{ type: "endpoint", id: "nonce", title: "Request a sign-in nonce", endpoint: ENDPOINTS.nonce },
			{ type: "endpoint", id: "verify", title: "Verify a wallet signature", endpoint: ENDPOINTS.verify },
		]
	},
	"api-market-data": {
		sections: [
			{
				type: "text", id: "market-data-intro", title: "Public market data", paragraphs: [
					"Public perpetual market endpoints return active market information and live market data. The GET orderbook/recent-trades/candles routes use pair_id; the trading-client order-book POST route uses pair.",
					"Laravel routes are appended to the configured API base URL, which already includes its /api segment.",
				]
			},
			{ type: "endpoint", id: "markets", title: "List perpetual markets", endpoint: ENDPOINTS.markets },
			{ type: "endpoint", id: "public-orderbook", title: "Get public order book", endpoint: ENDPOINTS.orderbookPublic },
			{ type: "endpoint", id: "tickers", title: "Get market tickers", endpoint: ENDPOINTS.tickers },
			{ type: "endpoint", id: "recent-trades", title: "Get recent trades", endpoint: ENDPOINTS.recentTrades },
			{ type: "endpoint", id: "candles", title: "Get candles", endpoint: ENDPOINTS.candles },
			{ type: "endpoint", id: "client-orderbook", title: "Get trading-client book data", endpoint: ENDPOINTS.orderbookLegacy },
		]
	},
	"api-orders": {
		sections: [
			{
				type: "text", id: "order-api-overview", title: "Order submission and management", paragraphs: [
					"Order placement, cancellation, TP/SL changes, and TWAP actions require an authenticated account. Request field names follow the Laravel JSON contract.",
					"Orders are matched transactionally. A market order's unfilled amount is cancelled; a limit order can leave a resting amount. Read order_status, filled_volume, and remaining_volume from the response.",
				]
			},
			{ type: "endpoint", id: "market-order", title: "Place a market order", endpoint: ENDPOINTS.marketOrder },
			{ type: "endpoint", id: "limit-order", title: "Place a limit order", endpoint: ENDPOINTS.limitOrder },
			{ type: "endpoint", id: "stop-order", title: "Place a stop order", endpoint: ENDPOINTS.stopOrder },
			{ type: "endpoint", id: "cancel-order", title: "Cancel an order", endpoint: ENDPOINTS.cancelOrder },
			{ type: "endpoint", id: "update-tpsl", title: "Update position TP/SL", endpoint: ENDPOINTS.updateTpSl },
			{ type: "endpoint", id: "twap-create", title: "Create a TWAP order", endpoint: ENDPOINTS.twapCreate },
			{ type: "endpoint", id: "twap-cancel", title: "Cancel a TWAP order", endpoint: ENDPOINTS.twapCancel },
		]
	},
	"api-positions": {
		sections: [
			{
				type: "text", id: "positions-api-overview", title: "Position management", paragraphs: [
					"Position actions operate on the authenticated user's position records. Close requests specify pair, position_id, amount, and closing side. Cross-margin risk is account-wide; isolated margin changes are position-specific.",
				]
			},
			{ type: "endpoint", id: "close-market-position", title: "Close with a market order", endpoint: ENDPOINTS.closeMarketPosition },
			{ type: "endpoint", id: "close-limit-position", title: "Close with a limit order", endpoint: ENDPOINTS.closeLimitPosition },
			{ type: "endpoint", id: "set-leverage", title: "Set market leverage", endpoint: ENDPOINTS.updateLeverage },
			{ type: "endpoint", id: "set-margin-mode", title: "Set margin mode", endpoint: ENDPOINTS.updateMarginMode },
			{ type: "endpoint", id: "add-margin", title: "Add isolated margin", endpoint: ENDPOINTS.addMargin },
			{ type: "endpoint", id: "remove-margin", title: "Remove isolated margin", endpoint: ENDPOINTS.removeMargin },
			{ type: "endpoint", id: "max-removable-margin", title: "Get maximum removable margin", endpoint: ENDPOINTS.maxRemovableMargin },
		]
	},
	"api-account": {
		sections: [
			{
				type: "text", id: "account-api-overview", title: "Account data", paragraphs: [
					"Account endpoints derive the user identity from the authenticated session. Account data returns market-specific positions, order activity, fills, funding payments, TWAP data, and margin settings.",
					"History list endpoints use limit and offset metadata unless the endpoint explicitly uses Laravel pagination.",
				]
			},
			{ type: "endpoint", id: "account-data", title: "Get account trading data", endpoint: ENDPOINTS.accountData },
			{ type: "endpoint", id: "account-balance", title: "Get account balance", endpoint: ENDPOINTS.balance },
			{ type: "endpoint", id: "wallet-balances", title: "Get perpetual wallet balances", endpoint: ENDPOINTS.walletBalances },
			{ type: "endpoint", id: "account-fees", title: "Get trading fee rates", endpoint: ENDPOINTS.tradeFee },
		]
	},
	"api-history": {
		sections: [
			{
				type: "text", id: "history-overview", title: "History and pagination", paragraphs: [
					"Authenticated history list endpoints return the matching records with total, limit, and offset. They default to 10 rows and cap the limit at 100. Use offset to continue from a prior page; these endpoints do not use page/per_page pagination.",
					"Date filters named start and end are interpreted as UTC calendar days, including the full end date. Funding-rate history is the exception: it uses the standard Laravel paginator and page/per_page.",
				]
			},
			{
				type: "list", id: "history-filters", title: "Common history filters", items: [
					{ term: "pair", definition: "Market identifier, or all where supported." },
					{ term: "side", definition: "all, buy, or sell where supported." },
					{ term: "start and end", definition: "Inclusive UTC dates in YYYY-MM-DD format." },
					{ term: "limit and offset", definition: "List size and row offset; default 10, maximum 100." },
					{ term: "Result shape", definition: "A success/data/message envelope containing endpoint-specific records and total/limit/offset." },
				]
			},
		]
	},
	"history-open-orders": {
		sections: [
			{ type: "text", id: "open-history-overview", title: "Open orders", paragraphs: ["Includes live status-0 orders and untriggered status-4 stop orders."] },
			{ type: "endpoint", id: "open-orders", title: "Get open orders", endpoint: ENDPOINTS.openOrdersHistory },
		]
	},
	"history-order-history": {
		sections: [
			{ type: "text", id: "order-history-overview", title: "Market and limit order history", paragraphs: ["Returns finished user orders, including status and filled quantity; order history excludes TP/SL-executed rows, which have a separate history endpoint."] },
			{ type: "endpoint", id: "closed-orders", title: "Get market and limit order history", endpoint: ENDPOINTS.closedOrdersHistory },
		]
	},
	"history-tpsl": {
		sections: [
			{ type: "text", id: "tpsl-history-overview", title: "TP/SL order history", paragraphs: ["Filters completed orders by close_reason tp or sl."] },
			{ type: "endpoint", id: "tpsl-orders", title: "Get TP/SL order history", endpoint: ENDPOINTS.tpslHistory },
		]
	},
	"history-positions": {
		sections: [
			{ type: "text", id: "position-history-overview", title: "Position history", paragraphs: ["The list combines currently open positions with closed-position events, sorted newest first. Closed event rows include exit details and realized PnL."] },
			{ type: "endpoint", id: "position-history", title: "Get position history", endpoint: ENDPOINTS.positionHistory },
			{ type: "endpoint", id: "pnl-history", title: "Get closed-position PnL history", endpoint: ENDPOINTS.pnlHistory },
		]
	},
	"history-fills": {
		sections: [
			{ type: "text", id: "fills-history-overview", title: "Fills", paragraphs: ["Fills are execution records sorted by trade execution time. TWAP fills can be filtered with order_type=twap."] },
			{ type: "endpoint", id: "fills-history", title: "Get fills", endpoint: ENDPOINTS.fillsHistory },
		]
	},
	"history-funding": {
		sections: [
			{ type: "text", id: "funding-history-overview", title: "Funding payments", paragraphs: ["Payment direction is determined by the sign of payment_amount, not by whether the position side is buy or sell."] },
			{ type: "endpoint", id: "funding-payments", title: "Get funding payments", endpoint: ENDPOINTS.fundingPayments },
		]
	},
	"history-deposits": {
		sections: [
			{ type: "text", id: "deposit-history-overview", title: "Deposit history", paragraphs: ["Deposit list records include the status label, chain transaction fields, gross amount, fees, credited amount, and timestamps."] },
			{ type: "endpoint", id: "deposit-history", title: "Get deposit history", endpoint: ENDPOINTS.depositHistory },
		]
	},
	"history-withdrawals": {
		sections: [
			{ type: "text", id: "withdrawal-history-overview", title: "Withdrawal history", paragraphs: ["Withdrawal list records include destination, transaction identifier, requested/net amounts, fees, status label, and timestamps."] },
			{ type: "endpoint", id: "withdraw-history", title: "Get withdrawal history", endpoint: ENDPOINTS.withdrawHistory },
			{ type: "endpoint", id: "withdraw-status", title: "Get withdrawal status", endpoint: ENDPOINTS.withdrawStatus },
		]
	},
	"api-export": {
		sections: [
			{
				type: "text", id: "export-overview", title: "CSV exports", paragraphs: [
					"CSV export routes return a streamed response with Content-Type: text/csv and an attachment Content-Disposition. Exports are generated for the authenticated account and use their associated history filters.",
					"Perpetual order, position, fill, funding, transfer, and TWAP exports cap the result set at 20,000 rows. Export dates are inclusive calendar dates; transfer exports use from_date and to_date.",
				]
			},
			{ type: "endpoint", id: "export-open-orders", title: "Open orders CSV", endpoint: ENDPOINTS.exportOpenOrders },
			{ type: "endpoint", id: "export-order-history", title: "Order history CSV", endpoint: ENDPOINTS.exportOrderHistory },
			{ type: "endpoint", id: "export-tpsl", title: "TP/SL history CSV", endpoint: ENDPOINTS.exportTpSl },
			{ type: "endpoint", id: "export-positions", title: "Position history CSV", endpoint: ENDPOINTS.exportPositions },
			{ type: "endpoint", id: "export-fills", title: "Fills CSV", endpoint: ENDPOINTS.exportFills },
			{ type: "endpoint", id: "export-funding", title: "Funding payments CSV", endpoint: ENDPOINTS.exportFundingPayments },
			{ type: "endpoint", id: "export-deposits", title: "Deposit history CSV", endpoint: ENDPOINTS.exportDeposits },
			{ type: "endpoint", id: "export-withdrawals", title: "Withdrawal history CSV", endpoint: ENDPOINTS.exportWithdrawals },
			{ type: "endpoint", id: "export-twap-active", title: "Active TWAP CSV", endpoint: ENDPOINTS.exportTwapActive },
			{ type: "endpoint", id: "export-twap-history", title: "TWAP order history CSV", endpoint: ENDPOINTS.exportTwapHistory },
			{ type: "endpoint", id: "export-twap-fills", title: "TWAP fills CSV", endpoint: ENDPOINTS.exportTwapFills },
		]
	},
	"api-funding": {
		sections: [
			{ type: "text", id: "funding-api-overview", title: "Funding endpoints", paragraphs: ["Current funding is public market data. Account-specific settled payment records are available in History."] },
			{ type: "endpoint", id: "funding-current", title: "Get current funding", endpoint: ENDPOINTS.fundingCurrent },
			{ type: "endpoint", id: "funding-history", title: "Get funding-rate history", endpoint: ENDPOINTS.fundingHistory },
		]
	},
	"api-transfers": {
		sections: [
			{ type: "text", id: "transfer-api-overview", title: "Deposits and withdrawals", paragraphs: ["Deposit and withdrawal requests require an authenticated session. Transfer processing verifies the transaction and account state server-side."] },
			{ type: "endpoint", id: "deposit", title: "Submit a deposit", endpoint: ENDPOINTS.deposit },
			{ type: "endpoint", id: "withdraw", title: "Request a withdrawal", endpoint: ENDPOINTS.withdraw },
			{ type: "endpoint", id: "withdraw-max", title: "Get maximum withdrawable amount", endpoint: ENDPOINTS.maxWithdrawable },
		]
	},
	"api-websocket": {
		sections: [
			{
				type: "text", id: "websocket-overview", title: "Broadcast updates", paragraphs: [
					"BitsBuys broadcasts market updates and authenticated account events through the configured Laravel broadcaster. Subscribe to public channels for market updates; private account channels require session-based channel authorization.",
					"Channel authorization uses the authenticated session. Do not expose server credentials in a browser client.",
				]
			},
			{ type: "endpoint", id: "mark-channel", title: "Mark-price channel", endpoint: ENDPOINTS.markChannel },
			{
				type: "list", id: "other-channels", title: "Other client channels", items: [
					{ term: "perpetual.oraclePrice-update", definition: "Oracle price updates." },
					{ term: "perpetual.orderbook-update", definition: "Order-book updates." },
					{ term: "private-perpetual.position-update.{userId}", definition: "Authenticated user's position updates." },
					{ term: "private-perpetual.crossMargin-update.{userId}", definition: "Authenticated user's cross-margin updates." },
					{ term: "private-margin-call-update.{userId}", definition: "Authenticated user's margin-call updates." },
				]
			},
		]
	},
	"api-errors": {
		sections: [
			{
				type: "text", id: "error-shapes", title: "Error responses", paragraphs: [
					"Successful Laravel JSON responses use a success, data, and message envelope. Failure responses use success=false with a message and may include field-level error data.",
					"Authentication failures use HTTP 401. Laravel validation and business failures can be represented in the response envelope; inspect success rather than relying only on the HTTP status.",
					"CSV routes return text/csv on success. A rejected request returns the route's JSON failure response instead of a CSV attachment.",
				]
			},
			{
				type: "table", id: "common-errors", title: "Common HTTP outcomes", headers: ["Status", "Meaning", "Client action"], rows: [
					["401", "Authenticated route has no valid BitsBuys session.", "Sign in and retry with session credentials and the XSRF token."],
					["422", "A request parameter, market condition, or trading guard failed.", "Read message/data and correct the request or account state."],
					["429", "The configured API request limit was exceeded.", "Wait for the rate-limit window before retrying."],
				]
			},
			{ type: "callout", id: "rate-limit", title: "Rate limit", body: "The API middleware is configured for 600 requests per minute, keyed by authenticated user ID or client IP. The limit applies at the API route group.", tone: "info" },
		]
	},
};

export const TAB_DATA = [
	{
		id: "docs", label: "BitsBuys Docs", groups: [{
			title: "BitsBuys Perpetuals", items: [
				{ title: "About BitsBuys", slug: "about-bitsbuys", children: [] },
				{ title: "Getting started", slug: "getting-started", children: [] },
				{
					title: "Trading", slug: "trading-overview", children: [
						{ title: "Order types", slug: "order-types", children: [] },
						{ title: "Margining", slug: "margining", children: [] },
						{ title: "Liquidations", slug: "liquidations", children: [] },
						{ title: "Funding", slug: "funding", children: [] },
						{ title: "Fees", slug: "fees", children: [] },
						{ title: "Positions and PnL", slug: "positions-pnl", children: [] },
						{ title: "Mark and oracle price", slug: "mark-oracle", children: [] },
						{ title: "Price guards and slippage", slug: "price-guards", children: [] },
					]
				},
				{ title: "Deposits and withdrawals", slug: "transfers", children: [] },
			]
		}]
	},
	{
		id: "api", label: "API Reference", groups: [{
			title: "API Reference", items: [
				{ title: "Authentication", slug: "api-authentication", children: [] },
				{ title: "Market data", slug: "api-market-data", children: [] },
				{ title: "Orders", slug: "api-orders", children: [] },
				{ title: "Positions", slug: "api-positions", children: [] },
				{ title: "Account", slug: "api-account", children: [] },
				{
					title: "History", slug: "api-history", children: [
						{ title: "Open orders", slug: "history-open-orders", children: [] },
						{ title: "Order history", slug: "history-order-history", children: [] },
						{ title: "TP/SL order history", slug: "history-tpsl", children: [] },
						{ title: "Positions history", slug: "history-positions", children: [] },
						{ title: "Fills", slug: "history-fills", children: [] },
						{ title: "Funding payments", slug: "history-funding", children: [] },
						{ title: "Deposit history", slug: "history-deposits", children: [] },
						{ title: "Withdrawal history", slug: "history-withdrawals", children: [] },
					]
				},
				{ title: "Export (CSV)", slug: "api-export", children: [] },
				{ title: "Funding", slug: "api-funding", children: [] },
				{ title: "Deposits and withdrawals", slug: "api-transfers", children: [] },
				{ title: "WebSocket", slug: "api-websocket", children: [] },
				{ title: "Errors and rate limits", slug: "api-errors", children: [] },
			]
		}]
	},
];
