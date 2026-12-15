import Controller from '@ember/controller';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';
import { CREATE_CUSTOMER_MUTATION } from 'ledgerline-web/utils/operations';

export default class CustomersController extends Controller {
  @service gql;
  @service router;

  @tracked name = '';
  @tracked email = '';
  @tracked error = null;
  @tracked saving = false;

  get canSave() {
    return this.name.trim() !== '' && this.email.includes('@') && !this.saving;
  }

  @action
  updateName(event) {
    this.name = event.target.value;
  }

  @action
  updateEmail(event) {
    this.email = event.target.value;
  }

  @action
  async save(event) {
    event.preventDefault();
    if (!this.canSave) return;
    this.saving = true;
    this.error = null;
    try {
      const data = await this.gql.request(CREATE_CUSTOMER_MUTATION, {
        input: { name: this.name.trim(), email: this.email.trim().toLowerCase() },
      });
      this.model.customers.push(data.createCustomer);
      this.name = '';
      this.email = '';
    } catch (e) {
      this.error = e.message;
    } finally {
      this.saving = false;
    }
  }
}
