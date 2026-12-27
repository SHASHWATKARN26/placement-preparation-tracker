export default {
  quant: [
    [1, 'A shirt costs ₹800 and is sold for ₹1,000. What is the profit percentage?', ['25%', '20%', '200%', '15%'], 'Profit is ₹200 on a cost of ₹800, and 200 ÷ 800 = 25%.'],
    [1, 'A train covers 180 km in 2.5 hours. What is its average speed?', ['72 km/h', '70 km/h', '75 km/h', '90 km/h'], '180 ÷ 2.5 = 72.'],
    [2, 'A can finish a job in 12 days and B in 18 days. How long do they take together?', ['7.2 days', '15 days', '6 days', '7.5 days'], 'Together they do 1/12 + 1/18 = 5/36 of the job each day, so they take 36 ÷ 5 = 7.2 days.'],
    [2, 'A price rises by 20% and then falls by 20%. What is the net change?', ['A fall of 4%', 'No change', 'A rise of 4%', 'A fall of 2%'], '1.2 × 0.8 = 0.96, which is 4% below the start.'],
    [3, 'Two dice are rolled. What is the probability that the sum is 8?', ['5/36', '1/6', '7/36', '1/9'], 'The pairs are (2,6), (3,5), (4,4), (5,3) and (6,2), so 5 of 36 outcomes.'],
    [3, 'In how many ways can the letters of LEVEL be arranged?', ['30', '120', '60', '20'], 'There are 5 letters with L twice and E twice: 5! ÷ (2! × 2!) = 30.'],
  ],
  logical: [
    [1, 'What comes next: 2, 6, 12, 20, 30, …?', ['42', '40', '36', '44'], 'The differences are 4, 6, 8, 10, so the next is 12. The terms are also n(n + 1).'],
    [1, 'If CAT is coded as DBU, how is DOG coded?', ['EPH', 'EPG', 'CNF', 'FQI'], 'Each letter moves one place forward: D to E, O to P, G to H.'],
    [2, 'Ravi walks 3 km north, turns right and walks 4 km. How far is he from where he started?', ['5 km', '7 km', '1 km', '12 km'], 'The path forms a right angle, so the distance is √(3² + 4²) = 5.'],
    [2, 'Pointing to a photo, Meera says, "He is the son of my paternal grandfather\'s only son." How is the person in the photo related to Meera?', ['Brother', 'Uncle', 'Cousin', 'Father'], "Taking the grandfather as her father's father, his only son is Meera's father, whose son is her brother."],
    [3, 'All managers are engineers. Some engineers are writers. Which conclusion must be true?', ['Some engineers are managers, if at least one manager exists', 'Some managers are writers', 'All engineers are managers', 'No manager is a writer'], 'The engineers who write may or may not be managers, so nothing links managers and writers.'],
    [3, 'Five people sit in a row. P is at the left end, Q is in the middle, R is immediately right of Q, and S is not at an end. Where is T?', ['At the right end', 'Second from the left', 'Fourth from the left', 'In the middle'], 'P, Q and R take seats 1, 3 and 4. S is not at an end, so S takes seat 2 and T takes seat 5.'],
  ],
  verbal: [
    [1, 'Choose the correct sentence.', ['Each of the students has submitted the form.', 'Each of the students have submitted the form.', 'Each of the student has submitted the form.', 'Each of the students are submitting the form.'], '"Each" is singular, so it takes "has", and "of the" is followed by a plural noun.'],
    [1, 'Which word is closest in meaning to "concise"?', ['Brief', 'Exact', 'Lengthy', 'Clever'], 'Concise writing says much in few words. "Exact" is closer to "precise".'],
    [2, 'Fill in the blank: "She has been working here ___ 2021."', ['since', 'for', 'from', 'by'], 'Use "since" with a starting point and "for" with a length of time.'],
    [2, 'Which word is opposite in meaning to "mitigate"?', ['Aggravate', 'Alleviate', 'Moderate', 'Investigate'], 'To mitigate is to make less severe. To aggravate is to make worse.'],
    [3, 'Choose the sentence with no error.', ['Neither the manager nor the engineers were available.', 'Neither the manager nor the engineers was available.', 'Neither the manager or the engineers were available.', 'Neither of the manager nor the engineers were available.'], 'With "neither … nor", the verb agrees with the nearer subject, which is the plural "engineers".'],
    [3, 'Order the parts: (1) the results were surprising (2) After the team ran the test twice (3) so they checked the data (4) and found a faulty sensor.', ['2, 1, 3, 4', '1, 2, 4, 3', '2, 3, 1, 4', '3, 4, 2, 1'], 'The time clause opens the sentence, the surprise causes the check, and the check leads to the discovery.'],
  ],
};
