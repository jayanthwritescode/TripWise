import { Fixture, prepare } from '../src/provider'
import type { TripRequest } from '../../../shared/contract'

// Planning heuristic for a fixed English fixture, never tokenization or billed usage.
for (const days of [1, 3, 10]) {
  const trip: TripRequest = {
    destination: 'Jaipur',
    start: '2027-01-01',
    end: '2027-01-' + String(days).padStart(2, '0'),
    interests: ['Art', 'Food'],
    budget: 1500,
    pace: 'balanced',
    travelers: 2,
    preferences: 'Vegetarian lunch, short walks',
  }
  const prompt = prepare(trip, true, false, 5400)
  const { response } = await new Fixture().generate(prompt)
  const input = Math.ceil(prompt.size / 4)
  const output = Math.ceil(JSON.stringify(response).length / 4)
  const estimate = (tokens: number) => Number(((input * 18182 + tokens * 27273) / 1000000).toFixed(1))
  console.log({
    source: 'fixture',
    days,
    input,
    output,
    maxTokens: prompt.input.max_tokens,
    estimatedNeurons: estimate(output),
    estimatedNeuronsAtCap: estimate(prompt.input.max_tokens),
  })
}
