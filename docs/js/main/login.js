import Api from "../Api.js";
import { InfoDialog } from "../Components.js";
import Options from "../Options.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
  }
  async login(username, password) {
    const response = await this.api.auth.login(username, password);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  isAuthenticated() {
    return this.api.auth.isAuthenticated();
  }
}

class ViewModel {

  /** @param {Model} model */
  constructor(model) {
    this.model = model;

    this.info = new InfoDialog();
    this.info.register();
    Api.SetAlert(async (message) => this.info.open(message));

    this.username = ko.observable('');
    this.password = ko.observable('');
  }

  async login() {
    const response = await this.model.login(this.username(), this.password());
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (this.model.isAuthenticated()) {
      window.location = `${Options.HttpRoot}/`;
    }
  }
}

ko.applyBindings(new ViewModel(new Model(new Api())));