import Api from "../../../Api.js";
import { InfoDialog } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
  }
  async resetPassword(oldPassword, newPassword, cmpPassword) {
    if (newPassword !== cmpPassword) {
      throw new Error('La contraseña nueva no coincide con la verificación.');
    }
    const response = await this.api.postRequest(
      `/sistema/resetPassword.php`,
      { oldPassword, newPassword, cmpPassword }
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async logout() {
    this.api.auth.logout();
  }
}

class ViewModel {
  /** @param {Model} model */
  constructor(model) {
    this.model = model;

    this.info = new InfoDialog();
    this.info.register();
    Api.SetAlert(async (message) => this.info.open(message));

    this.oldPassword = ko.observable('');
    this.newPassword = ko.observable('');
    this.cmpPassword = ko.observable('');
  }

  async actualizarPassword() {
    try {
      const response = await this.model.resetPassword(
        this.oldPassword(),
        this.newPassword(),
        this.cmpPassword(),
      );
      if (response?.message) {
        await this.info.open(response?.message);
      }
      if (response?.data && response?.data.updated) {
        this.model.logout();
      }
    } catch (error) {
      console.error(error);
      await this.info.open(error.message);
    }
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Model(new Api())));