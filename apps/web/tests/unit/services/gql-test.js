import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';
import { demoStore } from 'ledgerline-web/services/demo-data';

module('Unit | Service | gql', function (hooks) {
  setupTest(hooks);

  test('extracts the operation name from a document', async function (assert) {
    const service = this.owner.lookup('service:gql');
    // Demo mode resolves by operation name; a bogus operation surfaces the
    // resolver's error name, proving the extraction path end to end.
    // The demo store resolves synchronously, so the bogus operation throws
    // (not rejects) — assert on the thrown error's stable code.
    assert.throws(
      () => service.resolveDemo('mutation BogusMutation { nope }', {}),
      (error) => {
        assert.strictEqual(error.code, 'DEMO_UNRESOLVED');
        return true;
      },
    );
  });

  test('demo store keeps the trial balance balanced', function (assert) {
    const data = demoStore.resolve('TrialBalanceQuery', {});
    assert.true(data.trialBalance.balanced);
    assert.strictEqual(data.trialBalance.debitTotalCents, data.trialBalance.creditTotalCents);
  });

  test('demo store applies the invoice state machine', async function (assert) {
    const list = demoStore.resolve('InvoicesQuery', { status: 'draft' });
    const draft = list.invoices[0];
    assert.throws(
      () => demoStore.resolve('RecordPaymentMutation', { invoiceId: draft.id, amountCents: 100 }),
      (error) => {
        assert.strictEqual(error.code, 'INVALID_TRANSITION');
        return true;
      },
    );
  });
});
