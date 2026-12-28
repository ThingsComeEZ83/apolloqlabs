# ApolloQLabs Beginner's Guide to Options

Learn what an option does, what it costs, and how much you can lose. Practice with fake money before considering real money.

This guide is for education only. It is not investment advice. XYZ is a made-up stock, and every price below is hypothetical. The examples use standard U.S. stock options and ignore commissions, fees, taxes, and dividends.

## 1. What is an option?

An option is a contract based on a stock or another asset. It has four main parts:

- **Underlying:** the stock or asset the contract is based on.
- **Strike price:** the price at which the option buyer can buy or sell the stock.
- **Expiration:** the date the contract ends.
- **Premium:** the price paid for the option, quoted per share.

A standard U.S. stock option usually covers **100 shares**. If the premium is $3 per share, one contract costs $3 × 100 = **$300**. Some adjusted contracts cover a different amount, so check the contract details.

## 2. Calls and puts

Suppose XYZ trades at $100.

- A **call** gives its buyer the right, but not the obligation, to **buy** shares at the strike price.
- A **put** gives its buyer the right, but not the obligation, to **sell** shares at the strike price.

You can also sell an option you own before it expires to close your position. Its price before expiration can differ from its value at expiration.

### Buying a call

Buy one XYZ call with a $100 strike for $3 per share. You pay **$300**.

At expiration, the call is worth $0 if XYZ is at or below $100. Above $100, it is worth the difference between the stock price and $100, times 100.

**Call break-even at expiration = strike + premium = $100 + $3 = $103.**

### Buying a put

Buy one XYZ put with a $100 strike for $2 per share. You pay **$200**.

At expiration, the put is worth $0 if XYZ is at or above $100. Below $100, it is worth the difference between $100 and the stock price, times 100.

**Put break-even at expiration = strike − premium = $100 − $2 = $98.**

## 3. Compare the results

These are two separate examples, each held to expiration.

| XYZ at expiration | Call worth | Call profit or loss | Put worth | Put profit or loss |
|---|---:|---:|---:|---:|
| $94 | $0 | −$300 | $600 | +$400 |
| $100 | $0 | −$300 | $0 | −$200 |
| $102 | $200 | −$100 | $0 | −$200 |
| $103 | $300 | $0 | $0 | −$200 |
| $108 | $800 | +$500 | $0 | −$200 |

If XYZ rises from $100 to $102, the call buyer picked the right direction but still loses $100 at expiration. The move has to cover the premium.

The most a buyer can lose on a purchased call or put is the premium paid, plus any fees. Exercising an option can require much more money or create a stock position, so check what happens at expiration before opening a trade.

## 4. What changes an option's price?

- **Stock price:** All else equal, a rising stock usually raises call prices and lowers put prices.
- **Time:** An option's time value generally decreases as expiration approaches, all else equal. This is called time decay. It usually works against the buyer.
- **Implied volatility:** This reflects how much movement the options market is pricing in. Higher implied volatility generally makes both calls and puts more expensive. It can fall after an event such as an earnings report, and the option can lose value even if the stock moves in the expected direction.

## 5. Check the cost of getting in and out

The **bid** is the highest price buyers are currently offering. The **ask** is the lowest price sellers are currently asking. The difference is the **bid-ask spread**.

Suppose a call has a bid of $2.80 and an ask of $3.20. Buying one contract at the ask costs $320. Selling it immediately at the bid returns $280. That is a $40 difference before fees. A limit order lets you set the price you will accept, but it may not fill.

## 6. Selling options is different

The seller of an option takes on an obligation if the buyer exercises it. A call seller may have to sell shares at the strike price. A put seller may have to buy shares at the strike price. This is called **assignment**. Standard U.S. stock options can generally be exercised on any business day up to expiration.

Selling a call without owning the shares can lead to theoretically unlimited losses. Selling a put can lead to a large loss if the stock falls. The premium received does not make these positions safe.

## 7. Understand probability

A **probability of profit** is an estimate of how likely a position is to make money under a model's assumptions. It is not a promise. Finishing in the money is also different from making a profit: the call above is in the money at $102, but it still loses money at expiration.

A trade with a high estimated probability of profit can still lose much more than it gains. Always check the maximum loss as well.

## 8. Try it with fake money

1. Open the [ApolloQLabs Simulator](https://thingscomeez83.github.io/apolloqlabs/#tryit=sim&t=XYZ&S=100&iv=30&dte=30&L=bc100@3x1). This link fills in an unconfirmed practice ticket for the call above. Nothing opens until you choose to open it.
2. Before opening, write down the cost, the expiration break-even, and the maximum loss.
3. Open the practice position and record what happens.
4. Repeat with [the put example](https://thingscomeez83.github.io/apolloqlabs/#tryit=sim&t=XYZ&S=100&iv=30&dte=30&L=bp100@2x1).
5. Write down whether you followed your plan and what you would change.

The links use an example implied volatility of 30% and 30 days to expiration. The Simulator may show different model values as conditions change.

## 9. Check yourself

1. You buy two standard contracts at $1.50 per share. How much do you pay? **$300.**
2. You buy a put with a $50 strike for $2. What is its break-even at expiration? **$48.**
3. Can a purchased call lose its entire premium? **Yes.**

## Keep learning

- [Learn the basics](https://thingscomeez83.github.io/apolloqlabs/#learn-basics)
- [Learn about risk](https://thingscomeez83.github.io/apolloqlabs/#learn-risk)
- [Open the free Simulator](https://thingscomeez83.github.io/apolloqlabs/#simulator)

When you want more practice, ApolloQLabs **Pro ($29/month)** adds Learn modules including the Strategy Validation Lab, the planner, and the track record. [See ApolloQLabs membership](https://thingscomeez83.github.io/apolloqlabs/#store).

## Sources

- [SEC Investor.gov: An Introduction to Options](https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-63)
- [OCC: Characteristics and Risks of Standardized Options](https://www.theocc.com/company-information/documents-and-archives/options-disclosure-document)
