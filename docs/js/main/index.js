import Api from "../Api.js";
import MainNav from "../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
  }
}

class ViewModel {
  /** @param {Model} model */
  constructor(model) {
    this.model = model;
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Model(new Api())));