/* VicoPay Forex Academy Plus - learning content. Education only: nothing here is a trading signal or financial advice. */
window.FXD = (function () {
  var L = function (a) { return a; };
  var D = {};

  D.CANDLES = [
    ["Doji", "Open and close almost equal; tiny body.", "Indecision. The market is pausing.", "Wait for the next candle to show direction; never trade a doji alone."],
    ["Hammer", "Small body at the top, long lower wick (2x the body) after a fall.", "Sellers pushed price down but buyers pushed it back up.", "A possible bounce. Confirm with a candle that closes higher."],
    ["Hanging man", "Same shape as a hammer but after a rise.", "Warns that buyers may be tiring.", "Needs a bearish candle after it to matter."],
    ["Inverted hammer", "Small body at the bottom, long upper wick after a fall.", "Buyers tried to push up; possible turn.", "Confirmation candle needed."],
    ["Shooting star", "Small body at the bottom, long upper wick after a rise.", "Buyers failed to hold the high.", "A warning near resistance; wait for confirmation."],
    ["Bullish engulfing", "A large green candle fully covers the previous red candle.", "Buyers took control from sellers.", "Stronger at support after a downtrend."],
    ["Bearish engulfing", "A large red candle fully covers the previous green candle.", "Sellers took control from buyers.", "Stronger at resistance after an uptrend."],
    ["Morning star", "Three candles: big red, small indecision, big green.", "A downtrend may be ending.", "Best near strong support."],
    ["Evening star", "Three candles: big green, small indecision, big red.", "An uptrend may be ending.", "Best near strong resistance."],
    ["Piercing line", "Red candle, then green candle that closes above the red candle's midpoint.", "Buyers fighting back.", "Weaker than an engulfing; wait for confirmation."],
    ["Dark cloud cover", "Green candle, then red candle that closes below the green candle's midpoint.", "Sellers fighting back.", "Weaker than a bearish engulfing."],
    ["Three white soldiers", "Three strong green candles in a row, each closing higher.", "Strong buying momentum.", "Do not chase if price is already far from support."],
    ["Three black crows", "Three strong red candles in a row, each closing lower.", "Strong selling momentum.", "Do not chase if price is already far from resistance."],
    ["Marubozu", "A full-body candle with almost no wicks.", "One side controlled the whole period.", "Shows strength in the direction of the body."],
    ["Spinning top", "Small body with wicks on both sides.", "Indecision.", "Watch the next candle."],
    ["Tweezer top", "Two candles with equal highs after a rise.", "Resistance held twice.", "Possible turn down; confirm."],
    ["Tweezer bottom", "Two candles with equal lows after a fall.", "Support held twice.", "Possible turn up; confirm."],
    ["Harami", "A small candle inside the body of the previous large candle.", "The move is losing strength.", "Early warning only."],
    ["Pin bar", "A long wick showing price was rejected, small body.", "Rejection of a price level.", "Strong when it forms at a clear support or resistance."],
    ["Inside bar", "A candle completely inside the previous candle's range.", "Compression before a move.", "Many traders wait for a break of the mother candle high or low."]
  ];

  D.CHART_PATTERNS = [
    ["Support and resistance", "Price areas where it often pauses or turns.", "Mark levels where price turned 2 or more times."],
    ["Uptrend", "Higher highs and higher lows.", "Look for pullbacks to higher lows rather than chasing."],
    ["Downtrend", "Lower highs and lower lows.", "Look for pullbacks to lower highs."],
    ["Range / sideways", "Price bounces between a floor and a ceiling.", "Trade the edges only with small stops, or wait."],
    ["Double top", "Two peaks at about the same level (an M shape).", "A break below the middle valley can confirm."],
    ["Double bottom", "Two lows at about the same level (a W shape).", "A break above the middle peak can confirm."],
    ["Head and shoulders", "Three peaks, the middle one highest.", "A break of the neckline can signal a turn."],
    ["Inverse head and shoulders", "Three lows, the middle one lowest.", "A break above the neckline can signal a turn up."],
    ["Ascending triangle", "Flat top, rising lows.", "Often breaks up, but false breaks are common."],
    ["Descending triangle", "Flat bottom, falling highs.", "Often breaks down, but false breaks are common."],
    ["Symmetrical triangle", "Highs fall and lows rise toward a point.", "Wait for a candle close outside."],
    ["Flag", "A small slanted channel after a sharp move.", "Continuation pattern; trade in the direction of the first move."],
    ["Wedge", "Both lines slope the same way and narrow.", "Rising wedge often breaks down; falling wedge often breaks up."],
    ["Channel", "Price moves between two parallel trend lines.", "Buy near the lower line in an up-channel, sell near the upper in a down-channel."],
    ["Breakout and retest", "Price breaks a level, comes back to test it, then continues.", "Waiting for the retest avoids many false breakouts."],
    ["False breakout", "Price breaks a level but closes back inside.", "A reason to wait for a candle close."]
  ];

  D.INDICATORS = [
    ["Moving average (SMA)", "The average closing price over N candles.", "Smooths the trend. Price above a rising 50 or 200 average means an uptrend.", "Lags behind price; useless in ranges."],
    ["Exponential moving average (EMA)", "A moving average that weights recent prices more.", "Reacts faster than SMA.", "More false signals than SMA."],
    ["RSI (14)", "Momentum from 0 to 100.", "Above 70 is often called overbought, below 30 oversold.", "In strong trends RSI can stay extreme for a long time."],
    ["MACD", "Difference of two EMAs plus a signal line and histogram.", "Line crossings and histogram changes show momentum shifts.", "Lagging; poor in ranges."],
    ["Bollinger Bands", "A moving average with bands 2 standard deviations away.", "Narrow bands mean low volatility; wide bands mean high volatility.", "Touching a band is not a signal by itself."],
    ["ATR (14)", "Average True Range: the average candle size.", "Use it to place stops that fit the pair's volatility.", "Shows size, not direction."],
    ["Stochastic", "Where price closed inside its recent range (0 to 100).", "Similar to RSI; useful in ranges.", "Gives many false signals in trends."],
    ["Fibonacci retracement", "Levels (23.6, 38.2, 50, 61.8, 78.6%) between a swing high and low.", "Possible pullback zones in a trend.", "Subjective; use with support/resistance."],
    ["Pivot points", "Levels calculated from the previous day's high, low and close.", "Many traders watch them as intraday support and resistance.", "Only useful if others watch them too."],
    ["ADX", "Measures trend strength (not direction).", "Above about 25 often means a trending market.", "Lagging."],
    ["Parabolic SAR", "Dots that trail price.", "Shows trend direction and a trailing stop idea.", "Bad in ranges."],
    ["Ichimoku cloud", "A set of lines and a cloud for trend, momentum and levels.", "Price above the cloud means uptrend.", "Complex; learn on demo first."],
    ["Volume (tick volume)", "Number of price changes in a period.", "Rising volume with a breakout adds interest.", "In Forex, volume is tick volume, not total market volume."],
    ["Average daily range", "How many pips a pair normally moves per day.", "Helps set realistic targets.", "Changes with news and seasons."]
  ];

  // [symbol, name, type, note]
  D.PAIRS = [
    ["EURUSD", "Euro / US Dollar", "Major", "Most traded pair; usually tight spreads."],
    ["GBPUSD", "British Pound / US Dollar", "Major", "Called 'Cable'; can move fast on UK news."],
    ["USDJPY", "US Dollar / Japanese Yen", "Major", "Pip is 0.01. Sensitive to interest-rate differences."],
    ["USDCHF", "US Dollar / Swiss Franc", "Major", "Franc is often seen as a safe-haven currency."],
    ["AUDUSD", "Australian Dollar / US Dollar", "Major", "Linked to commodities and China news."],
    ["USDCAD", "US Dollar / Canadian Dollar", "Major", "Linked to oil prices."],
    ["NZDUSD", "New Zealand Dollar / US Dollar", "Major", "Called 'Kiwi'; often follows AUDUSD."],
    ["EURGBP", "Euro / British Pound", "Minor", "Often calmer, moves in ranges."],
    ["EURJPY", "Euro / Japanese Yen", "Cross", "Can be volatile; pip is 0.01."],
    ["GBPJPY", "British Pound / Japanese Yen", "Cross", "Called 'the Beast'; very volatile, risky for beginners."],
    ["EURCHF", "Euro / Swiss Franc", "Cross", "Usually slow."],
    ["AUDJPY", "Australian Dollar / Japanese Yen", "Cross", "A 'risk mood' pair."],
    ["EURAUD", "Euro / Australian Dollar", "Cross", "Wider spreads than majors."],
    ["EURCAD", "Euro / Canadian Dollar", "Cross", "Moves with oil and euro news."],
    ["GBPAUD", "British Pound / Australian Dollar", "Cross", "Volatile."],
    ["GBPCAD", "British Pound / Canadian Dollar", "Cross", "Volatile."],
    ["GBPCHF", "British Pound / Swiss Franc", "Cross", "Volatile."],
    ["AUDNZD", "Australian Dollar / New Zealand Dollar", "Cross", "Often ranges."],
    ["AUDCAD", "Australian Dollar / Canadian Dollar", "Cross", "Commodity currencies against each other."],
    ["CADJPY", "Canadian Dollar / Japanese Yen", "Cross", "Oil and risk mood."],
    ["CHFJPY", "Swiss Franc / Japanese Yen", "Cross", "Two safe-haven currencies."],
    ["NZDJPY", "New Zealand Dollar / Japanese Yen", "Cross", "Risk mood pair."],
    ["USDMXN", "US Dollar / Mexican Peso", "Exotic", "Wide spreads; high swap costs."],
    ["USDZAR", "US Dollar / South African Rand", "Exotic", "Volatile; wide spreads."],
    ["USDTRY", "US Dollar / Turkish Lira", "Exotic", "Extreme risk; large gaps and swaps."],
    ["USDNGN", "US Dollar / Nigerian Naira", "Exotic", "Not normally offered by global Forex brokers; shown for learning and conversion."],
    ["XAUUSD", "Gold / US Dollar", "Commodity", "Often traded like a currency pair; very volatile."],
    ["USDSGD", "US Dollar / Singapore Dollar", "Exotic", "Managed currency; calm."]
  ];

  // [name, open UTC hour, close UTC hour, note]
  D.SESSIONS = [
    ["Sydney", 22, 7, "Quiet. AUD and NZD pairs are most active."],
    ["Tokyo", 0, 9, "Asian session. JPY pairs are most active."],
    ["London", 7, 16, "Highest volume. Big moves in EUR and GBP pairs."],
    ["New York", 12, 21, "USD news. The London/New York overlap (12:00 to 16:00 UTC) is usually the busiest time."]
  ];

  D.EVENTS = [
    ["Interest rate decision", "A central bank (Fed, ECB, BoE...) sets its main rate.", "Higher rates can attract money to a currency. The words of the bank matter as much as the rate."],
    ["NFP (Non-Farm Payrolls)", "US jobs report, usually the first Friday of the month.", "Big USD moves for minutes or hours; spreads widen. Many beginners stay out."],
    ["CPI (inflation)", "How fast prices rise.", "Higher than expected inflation can mean higher rates later."],
    ["GDP", "Size of the economy.", "Strong growth often supports a currency."],
    ["FOMC minutes / statement", "Notes from the US central bank meeting.", "Can move USD pairs on tone changes."],
    ["Retail sales", "Consumer spending.", "A sign of economic health."],
    ["PMI", "Survey of business managers.", "Above 50 means expansion."],
    ["Unemployment rate", "Share of people without jobs.", "Read together with wages."],
    ["Central bank speeches", "Officials talk about plans.", "Sudden moves are common; stay careful."],
    ["Trade balance", "Exports minus imports.", "A surplus can support a currency."],
    ["Oil inventories", "US oil stock changes.", "Moves oil and CAD pairs."],
    ["Bank holidays", "Markets in a country are closed.", "Thin liquidity and odd moves."],
    ["Geopolitical news", "War, elections, sanctions.", "Safe havens (USD, CHF, JPY, gold) often react."],
    ["Flash crash / gaps", "Very fast price jump with no trades in between.", "Stops may fill far from your price. Use small risk."]
  ];

  // [name, idea, best market, main danger]
  D.STRATEGIES = [
    ["Trend following", "Trade in the direction of the higher time-frame trend using pullbacks.", "Trending", "Many small losses when the market ranges."],
    ["Support and resistance bounce", "Trade reactions at proven levels with a tight stop.", "Ranging", "Levels break; always use a stop."],
    ["Breakout and retest", "Enter after a level breaks and is retested.", "After consolidation", "False breakouts."],
    ["Moving-average crossover", "Fast average crossing slow average shows trend change.", "Trending", "Whipsaws in ranges."],
    ["RSI divergence", "Price makes a new extreme but RSI does not.", "End of moves", "A trend can continue much longer."],
    ["Pin bar at a level", "Rejection wick at support or resistance.", "Any with clear levels", "Needs patience; few setups."],
    ["Fibonacci pullback", "Enter near 38.2 to 61.8% of the last swing in a trend.", "Trending", "Subjective swing choice."],
    ["News avoidance", "Stay out 30 minutes around high-impact news.", "Always", "Missing some moves is the price of safety."],
    ["Scalping", "Very short trades for a few pips.", "High liquidity", "Spread and commission eat profits; stressful."],
    ["Swing trading", "Hold trades for days using daily charts.", "Trending", "Overnight swap and gap risk."]
  ];

  D.RISK_RULES = [
    "Risk 1% or less of your account on one trade while learning.",
    "Always decide your stop-loss BEFORE you enter.",
    "Never move a stop-loss further away to avoid a loss.",
    "Set a maximum daily loss (for example 3%) and stop trading when you reach it.",
    "Set a maximum weekly loss and take the rest of the week off if you hit it.",
    "Aim for a reward at least 1.5 times the risk, and measure it honestly.",
    "Do not trade more than 3 open trades at once while learning.",
    "Avoid trading the same currency in several pairs at the same time (hidden double risk).",
    "Do not trade because you are bored, angry or in a hurry.",
    "Never add to a losing trade hoping it will return.",
    "Use low leverage. Leverage makes wins and losses bigger.",
    "Avoid high-impact news until you are experienced.",
    "Do not risk money you need for food, rent, school fees or bills.",
    "Keep a journal of every trade, including your feelings.",
    "Practise on a demo account until you are consistent for at least 3 months."
  ];

  D.MISTAKES = [
    "Trading without a stop-loss", "Risking too much per trade", "Overtrading after a win or a loss", "Revenge trading", "Moving the stop-loss", "Closing winners too early and holding losers",
    "Trading every news release", "Following signals from strangers", "Using too much leverage", "Changing strategy after 2 losses", "No trading plan", "Ignoring the spread and swap",
    "Trading when tired or emotional", "Chasing a move that already ran", "Over-using indicators", "Believing 'guaranteed profit' groups", "Skipping the journal", "Going live too early",
    "Putting all money in one trade", "Not understanding the pip value of the pair"
  ];

  D.MYTHS = [
    ["You can double your money every week.", "Professionals aim for steady growth. Promises of fast doubling are the main scam sign."],
    ["More indicators mean more accuracy.", "Many indicators say the same thing. Simple charts often work better."],
    ["A high win rate guarantees profit.", "Win rate only matters together with the size of wins and losses."],
    ["Leverage makes you rich.", "Leverage makes losses bigger too and can empty an account quickly."],
    ["Someone can sell you a 100% winning robot.", "No robot wins all the time. Be careful with anyone asking you to pay for secret formulas or to send money to manage."],
    ["Demo trading is a waste of time.", "Demo is where you test your rules without losing real money."],
    ["The market is against me personally.", "Price does not know you. Review your own rules and risk."],
    ["You must trade every day.", "Waiting for good setups is part of the job."]
  ];

  D.BROKER_CHECK = [
    "Is the broker regulated by a respected regulator? Check the regulator's own website, not just the broker's page.",
    "Is the company name and licence number shown clearly?",
    "Can you withdraw a small amount successfully before depositing a lot?",
    "Does the broker ask you to send money to a personal bank account or phone number? Walk away.",
    "Are the spreads, commissions and swaps published?",
    "Is there a free demo account?",
    "Do clients complain about blocked withdrawals?",
    "Does someone promise guaranteed profit or fixed returns? That is a red flag.",
    "Is the website address exactly right (no extra letters)?",
    "Do they ask for your passwords or OTP codes? Never share them.",
    "Is the leverage extremely high (like 1:2000)? That increases risk.",
    "Is customer support reachable and honest about risk?"
  ];

  D.ORDERS = [
    ["Market order", "Buy or sell right now at the current price."],
    ["Buy limit", "Buy at a LOWER price than now, waiting for a dip."],
    ["Sell limit", "Sell at a HIGHER price than now, waiting for a rise."],
    ["Buy stop", "Buy at a HIGHER price than now, to catch a breakout up."],
    ["Sell stop", "Sell at a LOWER price than now, to catch a breakout down."],
    ["Stop-loss", "Closes your trade at a set loss to protect your account."],
    ["Take-profit", "Closes your trade at a set profit."],
    ["Trailing stop", "A stop-loss that follows price as the trade moves in your favour."]
  ];

  D.PSYCH = [
    "What was my plan today, and did I follow it?", "Which emotion was strongest during my trades?", "Did I trade because of a setup or because of boredom?", "What am I afraid of losing?",
    "Did I risk the amount I planned?", "What would I tell a friend who made this trade?", "What is one rule I broke this week?", "What went well that I should repeat?",
    "Do I feel the need to win back a loss? Why?", "Am I tired, hungry or distracted right now?", "How did I react to my last loss?", "What is my real goal in learning Forex?",
    "Am I comparing myself with people online?", "What is the smallest improvement I can make tomorrow?", "Did I check the news calendar?", "Did I take a break after a loss?",
    "Is my position size comfortable to sleep with?", "What setups do I understand well enough to trade?", "Which trades should I have skipped?", "What am I grateful for in my progress so far?",
    "Is this trade part of my plan or is it a feeling?", "How would I trade if there was no money involved?", "What does my journal say about my worst habit?", "Have I celebrated following my rules, even on a losing day?",
    "Am I willing to accept this stop-loss as the cost of the trade?", "What can I learn from the last 10 trades?", "Do I need a day off?", "Am I trading to make money or to feel excitement?",
    "What would make me quit for the day?", "What is my plan for tomorrow?"
  ];

  D.TIPS = [
    "Pips are the unit of price movement. For most pairs 1 pip = 0.0001; for JPY pairs 1 pip = 0.01.",
    "A lot is 100,000 units. A mini lot is 10,000 and a micro lot is 1,000.",
    "Spread is the broker's cost: the difference between buy and sell prices.",
    "A smaller position survives more mistakes. Size is the first lever of risk.",
    "A 50% loss needs a 100% gain to recover. Protect your capital first.",
    "Most beginners lose because of risk and emotion, not because of the wrong indicator.",
    "Higher time-frames (daily, 4-hour) show the real trend. Check them first.",
    "Wait for the candle to CLOSE before judging a breakout.",
    "Plan the trade, then trade the plan. Write the plan down.",
    "The best trade is sometimes no trade.",
    "Your journal is the cheapest mentor you can have.",
    "News can move price in seconds. Spreads widen. Plan around it.",
    "Correlation: EURUSD and GBPUSD often move together. Two trades there can mean double risk.",
    "Leverage is a tool, not a target. Use only what you need.",
    "Check the swap (overnight fee) before holding trades for days.",
    "Never trade with money you cannot afford to lose.",
    "A strategy needs at least 50 demo trades to say anything about it.",
    "Take a screenshot of each setup. Reviewing later teaches you faster.",
    "If a rule feels too strict, test it on demo. Do not break it on live.",
    "Do not look at the profit during a trade. Look at the plan.",
    "Support turned resistance (and the reverse) is one of the most reliable ideas in charts.",
    "Fridays: liquidity can drop before the weekend and gaps may appear on Monday.",
    "Put your stop beyond the level, not exactly on it. Price often tests levels.",
    "Risk-reward of 1:2 means you can lose more trades than you win and still grow, if you follow your rules.",
    "Do not average down into a losing trade.",
    "One setup you master is worth more than ten you half know.",
    "Sleep, food and walking improve trading decisions more than another indicator.",
    "Demo money teaches rules; live money teaches emotions. Move to live slowly and small.",
    "Keep records for tax and for learning.",
    "Be careful with anyone who contacts you privately offering to trade for you.",
    "Forex scams often use pictures of luxury and promises of quick returns. Real traders show their risk.",
    "Break a big goal into small weekly habits: study, practise, review.",
    "Read the candle's story: where did it open, where did it go, where did it close?",
    "Volatility changes: the same stop in pips can be too tight in news and too wide in quiet hours.",
    "Use alerts instead of staring at the chart all day.",
    "Do not trade the first minutes after a major news release.",
    "A losing streak is normal. Your risk size decides if it is survivable.",
    "Backtest by scrolling the chart left and recording trades honestly, without looking ahead.",
    "Be consistent before being profitable.",
    "Ask: where is my stop, where is my target, and what is my reason?",
    "Review every Sunday: what worked, what did not, what will I change?",
    "Commodity currencies (AUD, CAD, NZD) often react to commodity prices.",
    "JPY and CHF are often called safe havens in fear markets.",
    "Interest rate differences between two countries are a major long-term driver of a pair.",
    "Mid-week (Tuesday to Thursday) is often the most active period.",
    "Round numbers like 1.1000 often act as psychological levels.",
    "Never risk the rent, school fees or business money on a trade.",
    "Compounding works both ways. Small steady gains and small controlled losses are the goal.",
    "Check that your lot size matches your stop distance and your risk percentage.",
    "A trading plan should fit on one page.",
    "Accept that you will not catch every move.",
    "Learn one pair deeply before adding more.",
    "A screenshot of your plan before entering protects you from changing your mind in panic.",
    "If you cannot explain your trade in one sentence, do not take it.",
    "Pause after two losses in a row and review before the next trade.",
    "Be humble: markets can stay irrational longer than your account can stay solvent.",
    "Celebrate discipline, not profit.",
    "Education first, money later.",
    "Ask questions in the Academy Q&A board. Every trader started as a beginner.",
    "Use the glossary when you meet a new word. Words build confidence."
  ];

  // lesson path: [level, title, minutes]
  D.PATH = [
    ["Beginner", "What is Forex and who trades it", 10], ["Beginner", "Currency pairs, base and quote", 10], ["Beginner", "Pips, lots and pip value", 12], ["Beginner", "Bid, ask and spread", 8],
    ["Beginner", "How brokers make money", 8], ["Beginner", "Leverage and margin explained", 12], ["Beginner", "Order types", 10], ["Beginner", "Trading sessions and the best hours", 8],
    ["Beginner", "Reading a candlestick chart", 12], ["Beginner", "Time-frames", 8], ["Beginner", "Support and resistance", 12], ["Beginner", "Trends and ranges", 10],
    ["Beginner", "Your first demo account", 10], ["Beginner", "Staying safe: scams and fake signals", 10],
    ["Intermediate", "Risk management and position sizing", 15], ["Intermediate", "Risk-reward and expectancy", 12], ["Intermediate", "Candlestick patterns", 15], ["Intermediate", "Chart patterns", 15],
    ["Intermediate", "Moving averages", 12], ["Intermediate", "RSI and momentum", 12], ["Intermediate", "MACD", 10], ["Intermediate", "Bollinger Bands and volatility", 10],
    ["Intermediate", "Fibonacci and pullbacks", 12], ["Intermediate", "Multiple time-frame analysis", 12], ["Intermediate", "Building a trading plan", 15], ["Intermediate", "Keeping a trading journal", 10],
    ["Advanced", "Market structure", 15], ["Advanced", "Fundamental analysis and interest rates", 15], ["Advanced", "Trading the news safely", 12], ["Advanced", "Correlation between pairs", 12],
    ["Advanced", "Backtesting a strategy", 15], ["Advanced", "Trading psychology", 15], ["Advanced", "Drawdown and capital protection", 12], ["Advanced", "Scaling from demo to live", 12],
    ["Advanced", "Tax, records and discipline", 8], ["Advanced", "Creating your own rules", 15]
  ];

  // quiz bank: [topic, question, [options], correctIndex, explanation]
  D.QUIZ = [
    ["Basics", "In EURUSD, which currency is the base currency?", ["EUR", "USD", "Both", "Neither"], 0, "The first currency in a pair is the base. EURUSD shows how many USD buy one EUR."],
    ["Basics", "For most pairs, how big is 1 pip?", ["0.01", "0.0001", "0.1", "1.0"], 1, "1 pip is 0.0001 for most pairs; for JPY pairs it is 0.01."],
    ["Basics", "A standard lot equals how many units?", ["1,000", "10,000", "100,000", "1,000,000"], 2, "A standard lot is 100,000 units of the base currency."],
    ["Basics", "What is the spread?", ["The broker's profit from your deposit", "The difference between the bid and ask price", "A kind of tax", "The daily range"], 1, "Spread = ask minus bid. It is a cost of entering a trade."],
    ["Basics", "If you BUY EURUSD, you profit when:", ["EUR rises against USD", "USD rises against EUR", "The spread widens", "Volume falls"], 0, "Buying the pair means buying the base and selling the quote."],
    ["Basics", "Which session overlap is usually the busiest?", ["Sydney/Tokyo", "London/New York", "Tokyo/Sydney", "Weekend"], 1, "The London/New York overlap has the highest volume."],
    ["Basics", "What does leverage do?", ["Removes risk", "Increases both profit and loss", "Guarantees profit", "Reduces spread"], 1, "Leverage multiplies the size of the position, so wins and losses grow."],
    ["Basics", "What is margin?", ["The broker's fee", "Money held as a deposit to keep a trade open", "Your profit", "The spread"], 1, "Margin is the collateral the broker holds for your open trades."],
    ["Basics", "A 'margin call' means:", ["You won a bonus", "Your equity is too low for your open trades", "The market is closed", "The broker called to advertise"], 1, "Your free margin has become too small; the broker may close trades."],
    ["Basics", "Which is a 'major' pair?", ["USDZAR", "EURUSD", "USDTRY", "EURNZD"], 1, "Majors include USD against EUR, GBP, JPY, CHF, AUD, CAD, NZD."],
    ["Basics", "What does 'bid' mean?", ["The price you can sell at", "The price you can buy at", "The daily low", "A pending order"], 0, "Bid is what buyers are willing to pay, so it is where you SELL."],
    ["Basics", "What is a pipette?", ["1/10 of a pip", "10 pips", "A candle type", "A broker fee"], 0, "Many brokers show 5 decimals; the last digit is a pipette."],
    ["Risk", "A common beginner risk per trade is:", ["20%", "10%", "1% or less", "50%"], 2, "Many educators suggest risking 1% or less of the account per trade."],
    ["Risk", "If you lose 50% of your account, what gain do you need to recover?", ["50%", "75%", "100%", "150%"], 2, "From 50 back to 100 is a 100% gain."],
    ["Risk", "A stop-loss is used to:", ["Guarantee profit", "Limit the loss on a trade", "Increase leverage", "Cancel the spread"], 1, "A stop-loss closes the trade at a planned loss."],
    ["Risk", "A risk-reward ratio of 1:3 means:", ["Risk 3 to gain 1", "Risk 1 to gain 3", "Win 1 of 3 trades", "Three stop-losses"], 1, "You aim to gain three times what you risk."],
    ["Risk", "With a 40% win rate and 1:2 risk-reward, the system is:", ["Always losing", "Profitable on average (before costs)", "Impossible", "Guaranteed"], 1, "Expectancy = 0.4*2 - 0.6*1 = +0.2R per trade, before costs."],
    ["Risk", "Which is the WORST habit?", ["Using a stop-loss", "Moving your stop further away when losing", "Keeping a journal", "Risking 1%"], 1, "Moving a stop away turns a small planned loss into a big one."],
    ["Risk", "Risking 2% per trade, after 5 losses in a row your account is down about:", ["5%", "10%", "20%", "2%"], 1, "About 9.6% (compounded). Small risk helps survive losing streaks."],
    ["Risk", "Revenge trading means:", ["Trading after a loss to win it back quickly", "Trading with a mentor", "Copying a friend", "Using a demo"], 0, "It is emotional trading that usually makes the loss bigger."],
    ["Risk", "Which is the most important to survive long term?", ["A secret indicator", "Capital protection", "Maximum leverage", "More trades"], 1, "You cannot trade without capital."],
    ["Risk", "Why avoid two trades on EURUSD and GBPUSD at the same time?", ["They are illegal", "They often move together, doubling your risk", "They have no spread", "Brokers refuse"], 1, "Correlated pairs make hidden extra risk."],
    ["Charts", "A hammer candle after a fall suggests:", ["Possible bounce, needs confirmation", "Guaranteed rise", "Trend continues", "Nothing at all"], 0, "It shows rejection of lower prices but must be confirmed."],
    ["Charts", "A bullish engulfing candle is:", ["A small candle inside the last one", "A large green candle covering the previous red one", "A doji", "A gap"], 1, "It shows buyers taking control."],
    ["Charts", "An uptrend is made of:", ["Lower highs and lower lows", "Higher highs and higher lows", "Equal highs", "Only green candles"], 1, "Higher highs and higher lows define an uptrend."],
    ["Charts", "Support is:", ["A price area where buying often appears", "A kind of order", "A broker service", "Daily volume"], 0, "Price often stops falling at support."],
    ["Charts", "A 'false breakout' is when:", ["Price breaks a level but closes back inside", "The broker closes", "A candle has no wick", "Volume is zero"], 0, "Waiting for a candle close helps avoid some false breakouts."],
    ["Charts", "A doji shows:", ["Indecision", "Strong buying", "Strong selling", "Market closure"], 0, "Open and close are almost equal."],
    ["Charts", "Which time-frame usually shows the stronger trend?", ["1-minute", "5-minute", "Daily", "They are identical"], 2, "Higher time-frames carry more weight."],
    ["Charts", "A double top looks like:", ["W", "M", "V", "A straight line"], 1, "Two peaks at a similar level make an M shape."],
    ["Charts", "A pin bar has:", ["A long wick showing rejection", "No body", "Three candles", "A gap"], 0, "The long wick shows price was pushed back from a level."],
    ["Indicators", "RSI above 70 is often called:", ["Oversold", "Overbought", "Neutral", "Broken"], 1, "But in strong trends RSI can stay above 70 for long."],
    ["Indicators", "A moving average is:", ["A prediction", "The average price over a number of candles", "A news event", "A pattern"], 1, "It smooths price to show the trend."],
    ["Indicators", "ATR measures:", ["Trend direction", "Average candle range (volatility)", "News impact", "Spread"], 1, "Average True Range shows how far price usually moves."],
    ["Indicators", "Bollinger Bands widen when:", ["Volatility rises", "Volatility falls", "The market closes", "RSI is 50"], 0, "Wide bands mean higher volatility."],
    ["Indicators", "MACD is built from:", ["Two moving averages and a signal line", "Only volume", "News", "Pivot points"], 0, "It uses the difference of two EMAs and a signal line."],
    ["Indicators", "A Fibonacci retracement is drawn between:", ["Two news events", "A swing high and a swing low", "Two brokers", "Open and close of the week"], 1, "It shows possible pullback zones in a move."],
    ["Fundamentals", "Higher interest rates in a country usually:", ["Always weaken its currency", "Can attract capital and support its currency", "Close the market", "Cancel the spread"], 1, "It depends on expectations, but higher rates often support a currency."],
    ["Fundamentals", "NFP stands for:", ["Non-Farm Payrolls", "National Forex Policy", "New Fed Plan", "Net Fixed Price"], 0, "It is the US jobs report."],
    ["Fundamentals", "CPI measures:", ["Inflation", "Unemployment", "Trade", "Spread"], 0, "Consumer Price Index tracks price changes."],
    ["Fundamentals", "During high-impact news, spreads usually:", ["Shrink to zero", "Widen", "Stay fixed", "Disappear"], 1, "Liquidity drops and spreads widen."],
    ["Fundamentals", "Which currencies are often called safe havens?", ["AUD and NZD", "JPY and CHF", "MXN and TRY", "ZAR and NGN"], 1, "In fear markets, JPY and CHF often strengthen."],
    ["Fundamentals", "The CAD often reacts to the price of:", ["Coffee", "Oil", "Cocoa", "Cotton"], 1, "Canada is a large oil exporter."],
    ["Psychology", "Which feeling most often causes overtrading?", ["Boredom or the urge to win back", "Patience", "Planning", "Rest"], 0, "Emotion drives trades that are not in the plan."],
    ["Psychology", "The best way to handle a losing streak is to:", ["Double the size", "Pause, review the journal, reduce size", "Quit your job", "Remove the stop"], 1, "Review and reduce size; do not escalate."],
    ["Psychology", "A trading plan should be:", ["Written down before the trade", "Decided during the trade", "Secret from yourself", "Changed every hour"], 0, "A written plan reduces emotional decisions."],
    ["Psychology", "FOMO means:", ["Fear of missing out", "Forex order market option", "Fast order mode", "Full open margin"], 0, "It makes people chase moves late."],
    ["Psychology", "A good measure of a trading day is:", ["Profit only", "Did I follow my rules?", "Number of trades", "Lot size"], 1, "Process quality comes before profit."],
    ["Safety", "A person promises 'guaranteed 20% weekly profit'. This is:", ["Normal", "A scam warning sign", "A bank service", "A broker licence"], 1, "No one can guarantee profit in Forex."],
    ["Safety", "Should you give your broker password to a 'signal manager'?", ["Yes", "Never", "Only on weekends", "If they are friendly"], 1, "Never share passwords or OTP codes."],
    ["Safety", "Before depositing a lot with a broker, test:", ["A small withdrawal", "Only the logo", "The colour of the site", "Nothing"], 0, "A small successful withdrawal is a basic trust test."],
    ["Safety", "Is demo trading useful?", ["Yes, to test rules without risk", "No", "Only for experts", "It is illegal"], 0, "Demo accounts let you practise safely."],
    ["Safety", "'Send me money and I will trade it for you' is:", ["A safe investment", "A common fraud pattern", "A bank loan", "A broker feature"], 1, "Be very careful with anyone asking you to send them money to trade."],
    ["Orders", "A buy limit order is placed:", ["Above the current price", "Below the current price", "At any price", "Only on Fridays"], 1, "You wait for a lower price to buy."],
    ["Orders", "A sell stop order is placed:", ["Below the current price", "Above the current price", "Never", "At the spread"], 0, "It triggers a sell if price falls to that level."],
    ["Orders", "A take-profit order:", ["Closes a trade at a target profit", "Opens a trade", "Pays tax", "Adds leverage"], 0, "It locks in a planned profit."],
    ["Orders", "A trailing stop:", ["Follows price in your favour", "Stays at zero", "Doubles the lot", "Is a news filter"], 0, "It moves as price moves, protecting gains."],
    ["Maths", "You risk $20 on a trade with a $100 account. What percent is that?", ["2%", "20%", "0.2%", "10%"], 1, "20/100 = 20%. That is far too high for learning."],
    ["Maths", "Your account is $1,000 and you risk 1% on a trade. How much money are you risking?", ["$1", "$10", "$100", "$20"], 1, "1% of $1,000 is $10."],
    ["Maths", "Win rate 50%, average win $30, average loss $20. Expectancy per trade:", ["$5", "$10", "$25", "-$5"], 0, "0.5*30 - 0.5*20 = $5."]
  ];

  D.CHECKLISTS = {
    "Pre-trade checklist": ["I checked the higher time-frame trend", "I marked support and resistance", "I have a clear reason for this trade (one sentence)", "My stop-loss is set beyond the level", "My risk is 1% or less", "Reward is at least 1.5 times the risk", "No high-impact news in the next 30 minutes", "I am calm, rested and not chasing", "I am not already exposed to the same currency"],
    "Post-trade review": ["I took a screenshot of entry and exit", "I followed my plan (yes or no)", "I noted my emotion before and after", "I recorded the result in the journal", "I wrote one lesson", "I did not change the stop-loss during the trade"],
    "Weekly review": ["I counted wins, losses and the net result", "I checked if I broke any rules", "I found my best and worst trade", "I reviewed my emotions", "I chose ONE thing to improve next week", "I planned the news calendar for next week"],
    "Demo-to-live readiness": ["3 months of consistent demo results", "At least 100 demo trades journaled", "A written trading plan I follow", "Maximum drawdown I can accept is known", "I start live with the smallest size", "Money I can afford to lose only", "I understand my broker's spreads, swaps and withdrawal rules"],
    "Daily routine": ["Check the economic calendar", "Check higher time-frame charts", "Set the maximum loss for today", "Trade only my planned setups", "Write the journal", "Stop trading at the daily limit"],
    "Safety against scams": ["No one promised guaranteed profit", "I did not send money to a person to trade for me", "I checked the broker's regulator on the regulator's own site", "I never shared a password or OTP", "I verified the website address"]
  };

  D.EXTRA_GLOSSARY = [
    ["Pip", "The smallest common price move: 0.0001 for most pairs, 0.01 for JPY pairs."], ["Lot", "A trade size. A standard lot is 100,000 units."], ["Spread", "The difference between the buy (ask) and sell (bid) price."],
    ["Leverage", "Borrowed exposure that lets you control a larger position with less money."], ["Margin", "The deposit held by the broker to keep a trade open."], ["Equity", "Your balance plus or minus the profit or loss of open trades."],
    ["Free margin", "Equity minus the margin already used."], ["Stop-loss", "An order that closes a losing trade at a set price."], ["Take-profit", "An order that closes a trade at a target profit."], ["Slippage", "The difference between the expected price and the price you actually get."],
    ["Swap", "A fee or credit for holding a trade overnight."], ["Drawdown", "A fall from a peak in your account balance."], ["Bull market", "Prices are rising."], ["Bear market", "Prices are falling."],
    ["Liquidity", "How easily you can buy or sell without moving the price."], ["Volatility", "How much and how fast price moves."], ["Gap", "A jump in price between two candles with no trades in between."], ["Hedge", "A trade opened to reduce the risk of another."],
    ["Scalping", "Very short-term trading for small moves."], ["Swing trading", "Holding trades for days to weeks."], ["Day trading", "Opening and closing trades on the same day."], ["Demo account", "A practice account with virtual money."],
    ["Broker", "The company that gives you access to the market."], ["Regulator", "The official body that supervises brokers."], ["Base currency", "The first currency in a pair."], ["Quote currency", "The second currency in a pair."],
    ["Cross pair", "A pair that does not include the US dollar."], ["Exotic pair", "A major currency against a currency of a smaller economy."], ["Bid", "The price at which you can sell."], ["Ask", "The price at which you can buy."],
    ["Pipette", "A tenth of a pip."], ["Candlestick", "A bar showing open, high, low and close for a period."], ["Wick (shadow)", "The thin line showing the high or low of a candle."], ["Trend", "The general direction of price."],
    ["Breakout", "Price moves beyond a support or resistance level."], ["Pullback", "A small move against the trend before it continues."], ["Retracement", "A partial move back against the previous move."], ["Consolidation", "Price moving sideways in a small range."],
    ["Overbought", "Price rose a lot and some think it may fall."], ["Oversold", "Price fell a lot and some think it may rise."], ["Divergence", "Price and an indicator moving in different directions."], ["Confluence", "Several reasons pointing to the same price area."],
    ["Risk-reward ratio", "How much you aim to gain compared with how much you risk."], ["Win rate", "The percentage of trades that are profitable."], ["Expectancy", "The average result per trade over many trades."], ["Profit factor", "Gross profit divided by gross loss."],
    ["Position size", "How many lots or units you trade."], ["Overtrading", "Taking too many trades."], ["Journal", "A record of your trades and thoughts."], ["Backtest", "Testing a strategy on past price data."],
    ["Forward test", "Testing a strategy on a demo account in live market time."], ["Fundamental analysis", "Studying economic news and data."], ["Technical analysis", "Studying charts and price behaviour."], ["Sentiment", "The mood of the market."],
    ["Central bank", "The national bank that sets interest rates."], ["Quantitative easing", "A central bank creating money to buy bonds."], ["Safe haven", "An asset people buy when they are afraid."], ["Correlation", "How two prices move together."],
    ["Lot step", "The smallest change allowed in trade size."], ["Stop out", "The level where the broker closes trades automatically."], ["Hedging account", "An account that allows buy and sell on the same pair together."], ["NFP", "US Non-Farm Payrolls jobs report."]
  ];
  return D;
})();
