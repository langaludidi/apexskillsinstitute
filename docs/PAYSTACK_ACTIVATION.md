# Paystack activation

Production checkout defaults to disabled. Only live verified transactions can post to the production learner ledger. Do not point a Paystack test integration at the production ledger.

1. Configure a separate test environment/database and test Paystack merchant credentials.
2. Complete successful, declined, duplicate callback, invalid webhook, amount mismatch and reconciliation tests.
3. Set PAYSTACK_SECRET_KEY as a sensitive production-only Vercel variable using the approved live merchant secret. The worker secret has its own server-only scope.
4. Configure the Paystack webhook URL https://apexskillsinstitute.co.za/api/paystack-webhook.
5. After sign-off set APEX_PAYSTACK_ENABLED=true and redeploy. The finance admin can create a full outstanding balance link. Do not share before activation.
6. Reconcile provider settlement, installment allocations, manual payments and exceptions against the ledger. A full balance payment is posted at account level; schedule allocation needs separate reconciliation. Receipt delivery failures can be retried from Finance.
