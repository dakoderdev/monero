# Roadmap

Where monero goes next: an app anyone can use to keep track of their money, while David's mum can still start with her own setup almost instantly. Every item must help with what the app is for (writing down what comes in and goes out, and seeing the month at a glance). See `PRODUCT.md`.

How this file works:

- **Approved** is the work queue. The features bot takes the top item that isn't done and has no open pull request, builds it, and checks it off here in the same pull request. Only David adds items here.
- **Proposed** is where the weekly idea bot adds up to 3 ideas a week. Nothing here gets built until David moves it to Approved.
- Each item says what the person using the app gets, and "Done when" says how to tell it works. How to build it is left to whoever builds it.

## Approved

- [ ] **Start from Mum's setup or from scratch.** The first time someone opens the app with nothing saved, they choose how to start: with Mum's setup (her categories, groups, monthly bills and quick buttons, exactly as the app has them today) or with a short general setup for anyone. It takes one tap either way.
  - Done when: opening the app with no saved data shows the choice before anything else.
  - Done when: choosing Mum's setup gives the same categories, groups, monthly bills and quick buttons the app has today.
  - Done when: choosing to start from scratch gives a short, general list of categories with nothing specific to Mum (no consultorio, facultad, CISI or rent to the children).
  - Done when: someone who already has saved entries goes straight to their notebook, never sees the choice, and loses nothing.

- [ ] **Your own categories.** People can add a category of their own, rename one, or hide one they never use, for income or for spending.
  - Done when: a new category can be added to a group and picked when writing down an entry.
  - Done when: renaming a category shows the new name everywhere, past entries included.
  - Done when: a hidden category no longer appears when writing an entry, but its past entries still show and still count in totals.
  - Done when: Mum's setup and her saved entries look the same as before.

- [ ] **Choose which bills come back every month.** People can mark any category as a monthly bill, or stop one from coming back, so the app reminds them of the bills they actually pay.
  - Done when: a category marked as monthly shows up as still to pay the next month.
  - Done when: a bill that is turned off stops showing up from the next month, and its past payments stay.
  - Done when: Mum's monthly bills keep coming back as they do today.

- [ ] **Pick your quick buttons.** People choose which categories appear as the shortcuts in the first step of writing down an entry.
  - Done when: the shortcuts can be changed and the new ones show the next time an entry is written.
  - Done when: Mum's setup keeps particular, obra social and super as her shortcuts.

- [ ] **Back up and restore your notebook.** People can save their whole notebook to a file and load it again, so nothing is lost if the browser is cleared or they move to another computer or phone.
  - Done when: a backup file can be downloaded from the app.
  - Done when: loading that file in a browser with nothing saved shows the same entries, monthly bills and months as before.
  - Done when: loading a file that isn't a valid backup changes nothing and says why.

- [ ] **Split a shared payment among the people you choose.** The rent split that Mum uses for her children works for any group of people someone names, not only children.
  - Done when: people can name who a payment is split among and write down one amount per person.
  - Done when: Mum's split among her children works as it does today, with the same names.

## Proposed

_Empty for now. The weekly idea bot adds ideas here, and David moves the ones he wants up to Approved._
