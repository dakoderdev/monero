# Roadmap

Where monero goes next: an app anyone can use to keep track of their money, while David's mum can still start with her own setup almost instantly. Every item must help with what the app is for (writing down what comes in and goes out, and seeing the month at a glance). See `PRODUCT.md`.

How this file works:

- **Approved** is the work queue. The features bot takes the top item that isn't done and has no open pull request, builds it, and checks it off here in the same pull request. It skips any item marked "Waiting on David". Only David adds items here.
- **Proposed** is where the weekly idea bot adds up to 3 ideas a week. Nothing here gets built until David moves it to Approved.
- Each item says what the person using the app gets, and "Done when" says how to tell it works. How to build it is left to whoever builds it.

## Approved

- [ ] **Onboarding** (issue #6). The first time someone opens the app with nothing saved, a short onboarding sets it up for them. the onboarding should be able to build mom's or anyone's prefered setup without having even touched the main app with ease.
  - Done when: opening the app with no saved data shows the onboarding before anything else.
  - Done when: starting from Mum's setup takes a secret tap or place to add it on and gives the same categories, groups, monthly bills and quick buttons the app has today.
  - Done when: starting from scratch gives a short, general list of categories with nothing specific to Mum (no consultorio, facultad, CISI or rent to the children). and personalized if the user added those
  - Done when: someone who already has saved entries goes straight to their notebook, never sees the onboarding, and loses nothing.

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
  - Waiting on David: he hasn't decided on this one yet. The features bot skips this item until David removes this line.
  - Done when: the shortcuts can be changed and the new ones show the next time an entry is written.
  - Done when: Mum's setup keeps particular, obra social and super as her shortcuts.

- [ ] **Split a shared payment among the people you choose.** The rent split that Mum uses for her children works for any group of people someone names, not only children, and a group can be saved and used again for later payments.
  - Done when: people can name who a payment is split among and write down one amount per person.
  - Done when: a group of people can be saved once and picked again the next time, without typing the names again.
  - Done when: Mum's split among her children works as it does today, with the same names.

- [ ] **Settings: easier-to-read font and less motion** (issue #5). A settings section, under the profile once there is one, lets people switch the dotted amount font to the plain Inter font and turn down animations.
  - Done when: choosing the plain font shows every amount in Inter, and the choice is still there after reloading the app.
  - Done when: turning on reduced motion stops the app's animations, and the app also starts with it on when the device already asks for reduced motion.
  - Done when: onboarding has a short step to pick the font.
  - Done when: Mum's setup keeps the dotted font unless she changes it.

- [ ] **A layout made for computers** (issue #7). On a wide screen, like a laptop, the app uses the space with a design made for it, so Mum could use it comfortably on her notebook.
  - Done when: on a laptop-sized window, the app uses a desktop layout instead of a stretched or narrow phone layout.
  - Done when: on a phone-sized screen, the app looks and works exactly as it does today.
  - Done when: writing an entry, reviewing the month and importing a statement all work on both sizes.

- [ ] **Your account and profile** (issue #4). People sign in to an account and their notebook is kept with it, so nothing is lost if the browser is cleared and the same notebook opens on another computer or phone. A profile page shows who is signed in and is where settings live.
  - Waiting on David: the sign-in needs his help with the service and its secret keys. The features bot skips this item until David removes this line.
  - Done when: someone can create an account, sign in, and see their notebook after signing in on another browser.
  - Done when: entries already saved in the browser move into the account the first time they sign in, with nothing lost, Mum's included.
  - Done when: signing out leaves no one else able to see the notebook on that browser.

## Proposed

_Empty for now. The weekly idea bot adds ideas here, and David moves the ones he wants up to Approved._
