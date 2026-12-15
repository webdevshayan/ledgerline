import Controller from '@ember/controller';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';

export default class LoginController extends Controller {
  @service session;
  @service router;

  @tracked email = '';
  @tracked password = '';
  @tracked error = null;
  @tracked busy = false;

  @action
  updateEmail(event) {
    this.email = event.target.value;
  }

  @action
  updatePassword(event) {
    this.password = event.target.value;
  }

  @action
  async submit(event) {
    event.preventDefault();
    this.busy = true;
    this.error = null;
    try {
      await this.session.login(this.email.trim(), this.password);
      this.router.transitionTo('dashboard');
    } catch (e) {
      this.error = e.message;
    } finally {
      this.busy = false;
    }
  }

  @action
  useDemo() {
    this.session.startDemo();
    this.router.transitionTo('dashboard');
  }
}
