import Api from "../../../../Api.js";
import { ConfirmDialog, InfoDialog, CsvBlob } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/reportes/';
  }

  isGranted(permission) {
    return this.api.auth.isGranted(permission);
  }
}

class ViewModel {
  /** @param {Model} model */
  constructor(model) {
    this.model = model;
    this.info = new InfoDialog();
    this.info.register();
    Api.SetAlert(async (message) => this.info.open(message));

    this.confirm = new ConfirmDialog();
    this.confirm.register();

    const params = new URLSearchParams(window.location.search);
  }
}

MainNav.register('main-nav');
CsvBlob.Register();
ko.applyBindings(new ViewModel(new Model(new Api())));